const fs = require('fs');
const path = require('path');
const Seller = require('../models/sellerModel');
const Product = require('../models/productModel');
const Order = require('../models/orderModel');
const SellerSettings = require('../models/sellerSettingsModel');
const { generateToken } = require('./authController');
const SellerWalletTransaction = require('../models/sellerWalletTransactionModel');
const crypto = require('crypto');
const { verifyGoogleCredential } = require('../utils/googleAuth');
const { sendEmail } = require('../utils/emailService');

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const cleanupUploadedFiles = (filesObj) => {
  if (!filesObj) return;
  for (const fieldFiles of Object.values(filesObj)) {
    if (!Array.isArray(fieldFiles)) continue;
    for (const file of fieldFiles) {
      if (file?.path) {
        fs.unlink(file.path, () => {});
      }
    }
  }
};

// @desc    Register a new seller (with KYC documents)
// @route   POST /api/sellers
// @access  Public
const registerSeller = async (req, res) => {
  try {
    const {
      name, email, password, phoneNumber, nationalIdNumber,
      shopName, shopDescription, shopCategory,
      street, city, postalCode, country,
      googleCredential
    } = req.body;

    let resolvedName = name;
    let resolvedEmail = normalizeEmail(email);
    let resolvedPassword = password;

    if (googleCredential) {
      const googlePayload = await verifyGoogleCredential(googleCredential);
      resolvedName = googlePayload.name || resolvedName;
      resolvedEmail = normalizeEmail(googlePayload.email || resolvedEmail);
      // Google registration may not provide manual password.
      resolvedPassword = resolvedPassword || crypto.randomBytes(24).toString('hex');
    }

    if (!resolvedName || !resolvedEmail || !resolvedPassword) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    if (!googleCredential && String(resolvedPassword).length < 8) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    // 1. Ensure Multer successfully caught the files
    if (!req.files || !req.files.idCardImage || !req.files.merchantLicenseImage || !req.files.taxReceiptImage) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({ message: 'All KYC documents are required (ID, License, Tax Receipt)' });
    }

    // 2. Store only the generated basename (served strictly via authenticated admin endpoint)
    const idCardImage = path.basename(req.files.idCardImage[0].filename);
    const merchantLicenseImage = path.basename(req.files.merchantLicenseImage[0].filename);
    const taxReceiptImage = path.basename(req.files.taxReceiptImage[0].filename);

    // 3. Check if seller already exists by email, shop name, or national ID
    const sellerExists = await Seller.findOne({
      $or: [
        { email: resolvedEmail },
        { shopName: String(shopName || '').trim() },
        { nationalIdNumber: String(nationalIdNumber || '').trim() },
      ],
    });
    if (sellerExists) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({ message: 'A seller with that email, shop name, or national ID already exists' });
    }

    // 4. Create the Seller
    const seller = await Seller.create({
      name: String(resolvedName).trim(),
      email: resolvedEmail,
      password: resolvedPassword,
      phoneNumber,
      nationalIdNumber: String(nationalIdNumber || '').trim(),
      shopName: String(shopName || '').trim(),
      shopDescription,
      shopCategory,
      address: { street, city, postalCode, country },
      kycDocuments: { idCardImage, merchantLicenseImage, taxReceiptImage }
    });

    if (seller) {
      // 🛡️ Notice: We DO NOT send a JWT token here. 
      // They cannot log in yet. They must wait for Admin approval.
      return res.status(201).json({
        message: 'Registration successful! Your application has been sent to the Admin for approval.',
        sellerId: seller._id
      });
    } else {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({ message: 'Invalid seller data' });
    }
  } catch (error) {
    cleanupUploadedFiles(req.files);
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'A seller with that email, shop name, or national ID already exists' });
    }
    console.error(error);
    return res.status(500).json({ message: 'Seller registration failed' });
  }
};


// @desc    Auth seller & get token (Login)
// @route   POST /api/sellers/login
// @access  Public
const authSeller = async (req, res) => {
  try {
    const { email, password } = req.body;
    const seller = await Seller.findOne({ email: normalizeEmail(email) });

    if (seller && (await seller.matchPassword(password))) {
      
      // 🛡️ We keep the "Suspended" block, because suspended users shouldn't log in
      if (!seller.isActive) {
        return res.status(401).json({ message: 'Your account has been suspended. Please contact support.' });
      }

      // 👇 Notice we removed the `isApproved` block! We let them log in now.
      res.json({
        _id: seller._id,
        name: seller.name,
        email: seller.email,
        shopName: seller.shopName,
        isSeller: true, 
        isApproved: seller.isApproved, // 👈 CRUCIAL: Tell frontend their status
        token: generateToken(seller._id, 'seller'),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Google login for seller workspace
// @route   POST /api/sellers/google/login
// @access  Public
const googleLoginSeller = async (req, res) => {
  try {
    const { credential } = req.body;
    const { email } = await verifyGoogleCredential(credential);
    const seller = await Seller.findOne({ email });

    if (!seller) {
      return res.status(401).json({ message: 'No seller account found for this Google email' });
    }

    if (!seller.isActive) {
      return res.status(401).json({ message: 'Your account has been suspended. Please contact support.' });
    }

    return res.json({
      _id: seller._id,
      name: seller.name,
      email: seller.email,
      shopName: seller.shopName,
      isSeller: true,
      isApproved: seller.isApproved,
      token: generateToken(seller._id, 'seller'),
    });
  } catch (error) {
    return res.status(401).json({ message: error.message || 'Google authentication failed' });
  }
};

// @desc    Verify Google identity for seller registration prefill
// @route   POST /api/sellers/google/identity
// @access  Public
const googleIdentitySeller = async (req, res) => {
  try {
    const { credential } = req.body;
    const { email, name, googleId } = await verifyGoogleCredential(credential);
    return res.json({ email, name, googleId });
  } catch (error) {
    return res.status(401).json({ message: error.message || 'Google verification failed' });
  }
};

const logoutSeller = (req, res) => {
  // If you are using HTTP-only cookies for JWT later, this clears it:
  res.cookie('jwt', '', {
    httpOnly: true,
    expires: new Date(0),
  });
  res.status(200).json({ message: 'Seller logged out successfully' });
};

// @desc    Seller forgot password
// @route   POST /api/sellers/forgot-password
// @access  Public
const forgotSellerPassword = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }

  const seller = await Seller.findOne({ email: normalizeEmail(email) });
  if (!seller) {
    return res.json({ message: 'If the account exists, reset instructions have been sent.' });
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  seller.resetPasswordToken = hashedToken;
  seller.resetPasswordExpires = new Date(Date.now() + 1000 * 60 * 30);
  await seller.save();

  const baseResetUrl = process.env.SELLER_RESET_URL || 'http://localhost:5173/seller/reset-password';
  const resetUrl = `${baseResetUrl}/${rawToken}`;

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
      <h2>Seller Password Reset</h2>
      <p>You requested a password reset for your Gulit seller account.</p>
      <p>
        <a href="${resetUrl}" style="display:inline-block;padding:10px 16px;background:#16a34a;color:#fff;text-decoration:none;border-radius:8px;font-weight:700">
          Reset Password
        </a>
      </p>
      <p>Or open this link:</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>This link expires in 30 minutes.</p>
    </div>
  `;

  try {
    await sendEmail({
      to: seller.email,
      subject: 'Gulit Seller Password Reset',
      html,
    });
  } catch (error) {
    seller.resetPasswordToken = '';
    seller.resetPasswordExpires = undefined;
    await seller.save();
    console.error('Seller password reset email failed:', error.message);
    return res.status(500).json({ message: 'Failed to send reset email. Please try again later.' });
  }

  return res.json({
    message: 'If the account exists, reset instructions have been sent.',
  });
};

// @desc    Seller reset password
// @route   POST /api/sellers/reset-password/:token
// @access  Public
const resetSellerPassword = async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!token || !password) {
    return res.status(400).json({ message: 'Token and new password are required' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  const seller = await Seller.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!seller) {
    return res.status(400).json({ message: 'Invalid or expired reset token' });
  }

  seller.password = password;
  seller.resetPasswordToken = '';
  seller.resetPasswordExpires = undefined;
  await seller.save();

  return res.json({ message: 'Password reset successful' });
};

// @desc    Get seller wallet summary + recent transactions
// @route   GET /api/sellers/wallet
// @access  Private/Seller
const getSellerWallet = async (req, res) => {
  try {
    const seller = await Seller.findById(req.seller._id).select('walletBalance');

    if (!seller) {
      return res.status(404).json({ message: 'Seller not found' });
    }

    const transactions = await SellerWalletTransaction.find({ seller: req.seller._id })
      .populate('order', '_id totalPrice paidAt createdAt')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({
      walletBalance: Number(seller.walletBalance || 0),
      transactions,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};
// @desc    Get seller dashboard KPI summary & recent orders
// @route   GET /api/sellers/dashboard
// @access  Private/Seller
const getSellerDashboard = async (req, res) => {
  try {
    const sellerId = req.seller._id;
    const sellerIdStr = sellerId.toString();

    const [seller, sellerSettings, activeProducts, rawLowStockProducts, ordersAgg, recentOrdersRaw] = await Promise.all([
      Seller.findById(sellerId).select('walletBalance'),
      SellerSettings.findOne({ seller: sellerId }).select('performanceSettings.lowStockAlerts').lean(),
      Product.countDocuments({ seller: sellerId, countInStock: { $gt: 0 } }),
      Product.countDocuments({ seller: sellerId, countInStock: { $gt: 0, $lte: 5 } }),
      Order.aggregate([
        { $unwind: '$orderItems' },
        { $match: { 'orderItems.seller': sellerId } },
        {
          $group: {
            _id: '$_id',
            isPaid: { $first: '$isPaid' },
            isDelivered: { $first: '$isDelivered' },
            sellerRevenue: { $sum: { $ifNull: ['$orderItems.sellerRevenue', 0] } },
          },
        },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            pendingOrders: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$isPaid', true] }, { $eq: ['$isDelivered', false] }] }, 1, 0],
              },
            },
            totalSales: {
              $sum: { $cond: [{ $eq: ['$isPaid', true] }, '$sellerRevenue', 0] },
            },
          },
        },
      ]),
      Order.find({ 'orderItems.seller': sellerId })
        .populate('user', 'name')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    if (!seller) {
      return res.status(404).json({ message: 'Seller not found' });
    }

    const stats = ordersAgg[0] || { totalOrders: 0, pendingOrders: 0, totalSales: 0 };

    const recentOrders = recentOrdersRaw.map((order) => {
      const sellerItems = (order.orderItems || []).filter(
        (item) => item.seller && item.seller.toString() === sellerIdStr
      );
      const total = sellerItems.reduce(
        (sum, item) => sum + Number(item.sellerRevenue || Number(item.price || 0) * Number(item.qty || 0)),
        0
      );
      const status = order.isDelivered ? 'Delivered' : order.isPaid ? 'Paid / Pending Delivery' : 'Unpaid';
      return {
        _id: order._id,
        date: order.createdAt,
        customer: order.user?.name || 'Customer',
        total,
        status,
      };
    });

    const lowStockAlertsEnabled = sellerSettings?.performanceSettings?.lowStockAlerts !== false;
    const lowStockProducts = lowStockAlertsEnabled ? rawLowStockProducts : 0;

    return res.json({
      totalSales: Number(stats.totalSales || 0),
      totalOrders: Number(stats.totalOrders || 0),
      pendingOrders: Number(stats.pendingOrders || 0),
      activeProducts: Number(activeProducts || 0),
      lowStockProducts: Number(lowStockProducts || 0),
      walletBalance: Number(seller.walletBalance || 0),
      recentOrders,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Failed to load seller dashboard' });
  }
};

module.exports = {
  registerSeller,
  authSeller,
  googleLoginSeller,
  googleIdentitySeller,
  forgotSellerPassword,
  resetSellerPassword,
  logoutSeller,
  getSellerWallet,
  getSellerDashboard,
};
