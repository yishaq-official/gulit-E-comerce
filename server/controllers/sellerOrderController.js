const mongoose = require('mongoose');
const Order = require('../models/orderModel');

const filterOrderForSeller = (orderDoc, sellerId) => {
  const order = typeof orderDoc.toObject === 'function' ? orderDoc.toObject() : { ...orderDoc };
  const sellerIdStr = sellerId.toString();
  const sellerItems = (order.orderItems || []).filter(
    (item) => item.seller && item.seller.toString() === sellerIdStr
  );

  const sellerItemsTotal = sellerItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
    0
  );
  const sellerRevenue = sellerItems.reduce(
    (sum, item) => sum + Number(item.sellerRevenue || 0),
    0
  );

  return {
    ...order,
    orderItems: sellerItems,
    sellerItemsTotal,
    sellerRevenue,
  };
};

// @desc    Get all orders containing the logged-in seller's products
// @route   GET /api/sellers/orders
// @access  Private/Seller
const getSellerOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      'orderItems.seller': req.seller._id,
    })
      .populate('user', 'id name email')
      .sort({ createdAt: -1 });

    // Strip competitor line items on multi-seller orders
    const scopedOrders = orders.map((order) => filterOrderForSeller(order, req.seller._id));
    return res.json(scopedOrders);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Failed to fetch seller orders' });
  }
};

// @desc    Get order by ID for seller (scoped to own items)
// @route   GET /api/sellers/orders/:id
// @access  Private/Seller
const getSellerOrderById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id' });
    }

    const order = await Order.findById(req.params.id).populate('user', 'name email');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const sellerIdStr = req.seller._id.toString();
    const belongsToSeller = (order.orderItems || []).some(
      (item) => item.seller && item.seller.toString() === sellerIdStr
    );

    if (!belongsToSeller) {
      return res.status(403).json({ message: 'Not authorized to view this order' });
    }

    return res.json(filterOrderForSeller(order, req.seller._id));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update order status to delivered (seller must own item & order must be paid)
// @route   PUT /api/sellers/orders/:id/deliver
// @access  Private/Seller
const updateOrderToDelivered = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order id' });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const sellerIdStr = req.seller._id.toString();
    const belongsToSeller = (order.orderItems || []).some(
      (item) => item.seller && item.seller.toString() === sellerIdStr
    );

    if (!belongsToSeller) {
      return res.status(403).json({ message: 'Not authorized to update this order' });
    }

    if (!order.isPaid) {
      return res.status(400).json({ message: 'Order must be paid before marking as delivered' });
    }

    if (order.isDelivered) {
      return res.json(filterOrderForSeller(order, req.seller._id));
    }

    order.isDelivered = true;
    order.deliveredAt = Date.now();

    const updatedOrder = await order.save();
    return res.json(filterOrderForSeller(updatedOrder, req.seller._id));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = { getSellerOrders, getSellerOrderById, updateOrderToDelivered };