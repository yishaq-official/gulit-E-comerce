const mongoose = require('mongoose');
const axios = require('axios');
const Order = require('../models/orderModel');
const Product = require('../models/productModel');
const Seller = require('../models/sellerModel');
const SellerSettings = require('../models/sellerSettingsModel');
const SellerWalletTransaction = require('../models/sellerWalletTransactionModel');

const ALLOWED_PAYMENT_METHODS = new Set(['Chapa', 'Cash']);
const DEFAULT_COMMISSION_PCT = 10;
const roundMoney = (num) => Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;

const verifyChapaPayment = async (txRef, expectedTotal) => {
  const secretKey = process.env.CHAPA_SECRET_KEY;
  if (!secretKey) {
    return { ok: false, status: 501, message: 'Payment gateway verification is not configured' };
  }
  if (!txRef || typeof txRef !== 'string') {
    return { ok: false, status: 400, message: 'Payment reference (tx_ref) is required' };
  }

  try {
    const { data } = await axios.get(
      `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef.trim())}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
        timeout: 8000,
      }
    );

    const tx = data?.data;
    const paidAmount = Number(tx?.amount || 0);
    const currency = String(tx?.currency || '').toUpperCase();

    if (data?.status !== 'success' || tx?.status !== 'success') {
      return { ok: false, status: 400, message: 'Payment has not been verified by gateway' };
    }
    if (currency !== 'ETB' || roundMoney(paidAmount) < roundMoney(expectedTotal)) {
      return { ok: false, status: 400, message: 'Verified payment amount or currency mismatch' };
    }

    return {
      ok: true,
      paymentResult: {
        id: String(tx.tx_ref || tx.reference || txRef),
        status: String(tx.status),
        update_time: String(tx.updated_at || new Date().toISOString()),
        email_address: String(tx.email || ''),
      },
    };
  } catch (err) {
    console.error('Chapa verification error:', err.message);
    return { ok: false, status: 502, message: 'Unable to verify payment with gateway' };
  }
};

// @desc    Create new order (server-authoritative pricing & atomic stock decrement)
// @route   POST /api/orders
// @access  Private (Buyer)
const addOrderItems = async (req, res) => {
  const { orderItems, shippingAddress, paymentMethod } = req.body;

  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    return res.status(400).json({ message: 'No order items' });
  }

  if (!ALLOWED_PAYMENT_METHODS.has(String(paymentMethod || ''))) {
    return res.status(400).json({ message: 'Invalid payment method' });
  }

  if (
    !shippingAddress ||
    !String(shippingAddress.address || '').trim() ||
    !String(shippingAddress.city || '').trim() ||
    !String(shippingAddress.postalCode || '').trim() ||
    !String(shippingAddress.country || '').trim() ||
    !String(shippingAddress.phoneNumber || '').trim()
  ) {
    return res.status(400).json({ message: 'Complete shipping address and phone number are required' });
  }

  // Merge quantities per unique product ID and validate positive integers
  const qtyByProductId = new Map();
  for (const item of orderItems) {
    const productId = String(item?.product || item?._id || '');
    const qty = Number(item?.qty);

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({ message: 'Invalid product ID in order items' });
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Item quantity must be a positive integer' });
    }

    qtyByProductId.set(productId, (qtyByProductId.get(productId) || 0) + qty);
  }

  const productIds = Array.from(qtyByProductId.keys());
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  if (products.length !== productIds.length) {
    return res.status(404).json({ message: 'One or more products were not found' });
  }

  // Look up commission rate and vacation mode per seller (defaults to 10%)
  const sellerIds = [...new Set(products.map((p) => p.seller?.toString()).filter(Boolean))];
  const sellerSettingsList = await SellerSettings.find({ seller: { $in: sellerIds } })
    .select('seller basicShopInfo.shopName performanceSettings.vacationMode adminControlled.commissionPercentage')
    .lean();

  const vacationSeller = sellerSettingsList.find((s) => s.performanceSettings?.vacationMode);
  if (vacationSeller) {
    const shopLabel = vacationSeller.basicShopInfo?.shopName || 'A seller in your cart';
    return res.status(400).json({
      message: `${shopLabel} is currently on vacation and not accepting new orders.`,
    });
  }

  const commissionMap = new Map(
    sellerSettingsList.map((s) => [
      s.seller.toString(),
      Math.min(Math.max(Number(s.adminControlled?.commissionPercentage ?? DEFAULT_COMMISSION_PCT), 0), 100),
    ])
  );

  // Atomically reserve/decrement stock; roll back if any item lacks inventory
  const decremented = [];
  const rollbackStock = async () => {
    for (const entry of decremented) {
      await Product.updateOne(
        { _id: entry.productId },
        { $inc: { countInStock: entry.qty } }
      ).catch(() => {});
    }
  };

  try {
    for (const [productId, qty] of qtyByProductId.entries()) {
      const updated = await Product.findOneAndUpdate(
        { _id: productId, countInStock: { $gte: qty } },
        { $inc: { countInStock: -qty } },
        { new: true }
      );
      if (!updated) {
        await rollbackStock();
        const name = productMap.get(productId)?.name || productId;
        return res.status(400).json({ message: `Insufficient stock for "${name}"` });
      }
      decremented.push({ productId, qty });
    }

    let itemsPrice = 0;
    const calculatedItems = [];
    for (const [productId, qty] of qtyByProductId.entries()) {
      const product = productMap.get(productId);
      const unitPrice = roundMoney(product.price);
      const lineTotal = roundMoney(unitPrice * qty);
      const commissionPct = commissionMap.get(product.seller?.toString()) ?? DEFAULT_COMMISSION_PCT;
      const platformFee = roundMoney(lineTotal * (commissionPct / 100));
      const sellerRevenue = roundMoney(lineTotal - platformFee);

      itemsPrice += lineTotal;
      calculatedItems.push({
        name: product.name,
        qty,
        image: product.image,
        price: unitPrice,
        product: product._id,
        seller: product.seller,
        platformFee,
        sellerRevenue,
      });
    }

    itemsPrice = roundMoney(itemsPrice);
    const shippingPrice = itemsPrice > 1000 ? 0 : 50;
    const taxPrice = roundMoney(itemsPrice * 0.15);
    const totalPrice = roundMoney(itemsPrice + shippingPrice + taxPrice);

    const order = new Order({
      user: req.user._id,
      orderItems: calculatedItems,
      shippingAddress: {
        address: String(shippingAddress.address).trim(),
        city: String(shippingAddress.city).trim(),
        postalCode: String(shippingAddress.postalCode).trim(),
        country: String(shippingAddress.country).trim(),
        phoneNumber: String(shippingAddress.phoneNumber).trim(),
      },
      paymentMethod: String(paymentMethod),
      itemsPrice,
      taxPrice,
      shippingPrice,
      totalPrice,
    });

    const createdOrder = await order.save();
    return res.status(201).json(createdOrder);
  } catch (error) {
    await rollbackStock();
    console.error('Create order error:', error);
    return res.status(500).json({ message: 'Failed to create order' });
  }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private (Owner or Admin)
const getOrderById = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid order id' });
  }

  const order = await Order.findById(req.params.id).populate('user', 'name email');

  if (!order) {
    return res.status(404).json({ message: 'Order not found' });
  }

  const ownerId = order.user?._id?.toString() || order.user?.toString();
  if (ownerId !== req.user._id.toString() && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Not authorized to view this order' });
  }

  return res.json(order);
};

const getMyOrders = async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  return res.json(orders);
};

// @desc    Mark order as paid and credit seller wallets idempotently
// @route   PUT /api/orders/:id/pay
// @access  Private (Order Owner)
const updateOrderToPaid = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid order id' });
  }

  const existingOrder = await Order.findById(id);
  if (!existingOrder) {
    return res.status(404).json({ message: 'Order not found' });
  }

  if (existingOrder.user.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to pay for this order' });
  }

  if (existingOrder.isPaid) {
    return res.json(existingOrder);
  }

  // Verify payment strictly server-side; mock payments are disabled unless explicitly opted in outside production
  const allowMockPayments =
    process.env.NODE_ENV !== 'production' && process.env.ALLOW_MOCK_PAYMENTS === 'true';

  let paymentResult;
  if (process.env.CHAPA_SECRET_KEY) {
    const verification = await verifyChapaPayment(req.body.tx_ref || req.body.id, existingOrder.totalPrice);
    if (!verification.ok) {
      return res.status(verification.status).json({ message: verification.message });
    }
    paymentResult = verification.paymentResult;
  } else if (allowMockPayments) {
    paymentResult = {
      id: String(req.body.id || `MOCK_${Date.now()}`),
      status: 'MOCK_COMPLETED',
      update_time: new Date().toISOString(),
      email_address: String(req.user.email || ''),
    };
  } else {
    return res.status(501).json({
      message: 'Live payment verification is not configured on this server',
    });
  }

  // Atomically transition isPaid: false -> true so concurrent calls cannot double-settle
  const paidOrder = await Order.findOneAndUpdate(
    { _id: id, user: req.user._id, isPaid: false },
    {
      $set: {
        isPaid: true,
        paidAt: new Date(),
        paymentResult,
      },
    },
    { new: true }
  );

  if (!paidOrder) {
    const alreadyPaid = await Order.findById(id);
    return res.json(alreadyPaid);
  }

  // Aggregate authoritative seller revenue per seller from the persisted order
  const sellerRevenueMap = new Map();
  for (const item of paidOrder.orderItems) {
    if (!item.seller) continue;
    const sellerId = item.seller.toString();
    const currentAmount = sellerRevenueMap.get(sellerId) || 0;
    sellerRevenueMap.set(sellerId, roundMoney(currentAmount + Number(item.sellerRevenue || 0)));
  }

  // Claim idempotency via unique-indexed transaction insert FIRST, THEN increment wallet balance
  for (const [sellerId, amount] of sellerRevenueMap.entries()) {
    if (amount <= 0) continue;

    try {
      await SellerWalletTransaction.create({
        seller: sellerId,
        order: paidOrder._id,
        amount,
        type: 'CREDIT',
        note: `Order payment settled: ${paidOrder._id}`,
      });
    } catch (err) {
      if (err?.code === 11000) {
        continue; // Already credited by a concurrent/prior call
      }
      console.error('Wallet transaction insert error:', err);
      continue;
    }

    await Seller.findByIdAndUpdate(sellerId, { $inc: { walletBalance: amount } });
  }

  return res.json(paidOrder);
};

// @desc    Buyer confirms own paid order as delivered
// @route   PUT /api/orders/:id/deliver
// @access  Private (Buyer)
const updateOrderToDelivered = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid order id' });
  }

  const order = await Order.findById(req.params.id);

  if (!order) {
    return res.status(404).json({ message: 'Order not found' });
  }

  if (order.user.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to update this order' });
  }

  if (!order.isPaid) {
    return res.status(400).json({ message: 'Order must be paid before delivery confirmation' });
  }

  if (order.isDelivered) {
    return res.json(order);
  }

  order.isDelivered = true;
  order.deliveredAt = Date.now();

  const updatedOrder = await order.save();
  return res.json(updatedOrder);
};

module.exports = {
  addOrderItems,
  getOrderById,
  getMyOrders,
  updateOrderToPaid,
  updateOrderToDelivered,
};
