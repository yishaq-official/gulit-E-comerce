const mongoose = require('mongoose');
const Product = require('../models/productModel');
const Order = require('../models/orderModel');
const SellerSettings = require('../models/sellerSettingsModel');
const { escapeRegex } = require('../utils/securityUtils');

// @desc    Fetch all products (honors seller vacationMode & stockAutoHideWhenZero)
// @route   GET /api/products
// @access  Public
const getProducts = async (req, res) => {
  try {
    const safeKeyword = escapeRegex(req.query.keyword);
    const keyword = safeKeyword
      ? { name: { $regex: safeKeyword, $options: 'i' } }
      : {};

    const safeCategory = escapeRegex(req.query.category);
    const category = safeCategory
      ? { category: { $regex: `^${safeCategory}$`, $options: 'i' } }
      : {};

    const [vacationSettings, autoHideSettings] = await Promise.all([
      SellerSettings.find({ 'performanceSettings.vacationMode': true }).select('seller').lean(),
      SellerSettings.find({ 'performanceSettings.stockAutoHideWhenZero': true }).select('seller').lean(),
    ]);

    const vacationSellerIds = vacationSettings.map((s) => s.seller).filter(Boolean);
    const autoHideSellerIds = autoHideSettings.map((s) => s.seller).filter(Boolean);

    const conditions = [];
    if (safeKeyword) conditions.push(keyword);
    if (safeCategory) conditions.push(category);
    if (vacationSellerIds.length > 0) {
      conditions.push({ seller: { $nin: vacationSellerIds } });
    }
    if (autoHideSellerIds.length > 0) {
      conditions.push({
        $or: [
          { seller: { $nin: autoHideSellerIds } },
          { countInStock: { $gt: 0 } },
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};
    const products = await Product.find(filter);

    return res.json(products);
  } catch (error) {
    return res.status(500).json({ message: 'Server Error' });
  }
};
// @desc    Fetch single product
// @route   GET /api/products/:id
// @access  Public
const getProductById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }
    const product = await Product.findById(req.params.id).lean();

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const settings = await SellerSettings.findOne({ seller: product.seller })
      .select('performanceSettings.vacationMode performanceSettings.autoReplyMessage')
      .lean();

    const shopVacationMode = Boolean(settings?.performanceSettings?.vacationMode);
    const shopAutoReplyMessage = shopVacationMode
      ? String(settings?.performanceSettings?.autoReplyMessage || '').trim()
      : '';

    return res.json({
      ...product,
      shopVacationMode,
      shopAutoReplyMessage,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Create a product
// @route   POST /api/products
// @access  Private/Seller
const createProduct = async (req, res) => {
    try {
        // 1. Get data from the request body
        const { name, price, description, image, brand, category, countInStock } = req.body;

        // 2. Create the product
        const product = new Product({
            name,
            price,
            user: req.user._id,   // 👈 The User ID (Standard)
            seller: req.user._id, // 👈 THE MAGIC: Link to the logged-in Seller
            image,
            brand,
            category,
            countInStock,
            numReviews: 0,
            description,
        });

        // 3. Save to database
        const createdProduct = await product.save();
        res.status(201).json(createdProduct);
        
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Product creation failed' });
    }
};

const createProductReview = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const { rating, comment } = req.body;
    const numericRating = Number(rating);
    const trimmedComment = String(comment || '').trim();

    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }
    if (!trimmedComment) {
      return res.status(400).json({ message: 'Review comment is required' });
    }

    const product = await Product.findById(req.params.id);

    if (product) {
      // 1. Check if already reviewed
      const alreadyReviewed = product.reviews.find(
        (r) => r.user.toString() === req.user._id.toString()
      );

      if (alreadyReviewed) {
        return res.status(400).json({ message: 'You have already reviewed this product' });
      }

      // 2. Check if bought and delivered
      const hasBoughtAndDelivered = await Order.findOne({
        user: req.user._id,
        isDelivered: true,
        'orderItems.product': product._id,
      });

      if (!hasBoughtAndDelivered) {
        return res.status(400).json({ message: 'You can only review products after they have been delivered to you.' });
      }

      // 3. Create review
      const review = {
        name: req.user.name,
        rating: Math.round(numericRating),
        comment: trimmedComment,
        user: req.user._id,
      };

      product.reviews.push(review);
      product.numReviews = product.reviews.length;
      product.rating =
        product.reviews.reduce((acc, item) => item.rating + acc, 0) /
        product.reviews.length;

      await product.save();
      return res.status(201).json({ message: 'Review added successfully' });
    } else {
      return res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
    getProducts,
    getProductById,
    createProduct,
    createProductReview,
};