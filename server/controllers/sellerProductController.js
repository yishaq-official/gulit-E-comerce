const mongoose = require('mongoose');
const Product = require('../models/productModel');

const isSafeImagePath = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') && !trimmed.includes('..')) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};

// @desc    Get all products for the logged-in seller
// @route   GET /api/sellers/products
// @access  Private/Seller
const getSellerProducts = async (req, res) => {
  try {
    const products = await Product.find({ seller: req.seller._id });
    return res.json(products);
  } catch (error) {
    return res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Create a new product
// @route   POST /api/sellers/products
// @access  Private/Seller
const createSellerProduct = async (req, res) => {
  try {
    const { name, price, originalPrice, description, image, images, brand, category, countInStock } = req.body;

    const numericPrice = Number(price);
    const numericOriginalPrice = originalPrice !== undefined ? Number(originalPrice) : 0;
    const numericStock = Number(countInStock);

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ message: 'Price must be a positive number' });
    }
    if (!Number.isFinite(numericOriginalPrice) || numericOriginalPrice < 0) {
      return res.status(400).json({ message: 'Original price cannot be negative' });
    }
    if (numericOriginalPrice > 0 && numericOriginalPrice <= numericPrice) {
      return res.status(400).json({ message: 'Original price must be greater than selling price (or 0)' });
    }
    if (!Number.isInteger(numericStock) || numericStock < 0) {
      return res.status(400).json({ message: 'Stock count must be a non-negative integer' });
    }
    if (!isSafeImagePath(image)) {
      return res.status(400).json({ message: 'Valid main product image is required' });
    }

    const safeImages = Array.isArray(images) ? images.filter(isSafeImagePath).slice(0, 5) : [];

    const product = new Product({
      name: String(name || '').trim(),
      price: numericPrice,
      originalPrice: numericOriginalPrice,
      seller: req.seller._id,
      image: image.trim(),
      images: safeImages,
      brand: String(brand || '').trim(),
      category: String(category || '').trim(),
      countInStock: numericStock,
      numReviews: 0,
      description: String(description || '').trim(),
    });

    const createdProduct = await product.save();
    return res.status(201).json(createdProduct);
  } catch (error) {
    return res.status(400).json({ message: 'Failed to create product' });
  }
};

// @desc    Update an existing product
// @route   PUT /api/sellers/products/:id
// @access  Private/Seller
const updateSellerProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const { name, price, originalPrice, description, image, images, brand, category, countInStock } = req.body;

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (product.seller.toString() !== req.seller._id.toString()) {
      return res.status(403).json({ message: 'You do not have permission to edit this product' });
    }

    const nextPrice = price !== undefined ? Number(price) : product.price;
    const nextOriginalPrice = originalPrice !== undefined ? Number(originalPrice) : product.originalPrice;
    const nextStock = countInStock !== undefined ? Number(countInStock) : product.countInStock;

    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      return res.status(400).json({ message: 'Price must be a positive number' });
    }
    if (!Number.isFinite(nextOriginalPrice) || nextOriginalPrice < 0) {
      return res.status(400).json({ message: 'Original price cannot be negative' });
    }
    if (nextOriginalPrice > 0 && nextOriginalPrice <= nextPrice) {
      return res.status(400).json({ message: 'Original price must be greater than selling price (or 0)' });
    }
    if (!Number.isInteger(nextStock) || nextStock < 0) {
      return res.status(400).json({ message: 'Stock count must be a non-negative integer' });
    }
    if (image !== undefined && !isSafeImagePath(image)) {
      return res.status(400).json({ message: 'Invalid product image path' });
    }

    product.name = name !== undefined ? String(name).trim() : product.name;
    product.price = nextPrice;
    product.originalPrice = nextOriginalPrice;
    product.description = description !== undefined ? String(description).trim() : product.description;
    product.image = image !== undefined ? image.trim() : product.image;
    product.images = Array.isArray(images) ? images.filter(isSafeImagePath).slice(0, 5) : product.images;
    product.brand = brand !== undefined ? String(brand).trim() : product.brand;
    product.category = category !== undefined ? String(category).trim() : product.category;
    product.countInStock = nextStock;

    const updatedProduct = await product.save();
    return res.json(updatedProduct);
  } catch (error) {
    return res.status(400).json({ message: 'Failed to update product' });
  }
};

// @desc    Delete a product
// @route   DELETE /api/sellers/products/:id
// @access  Private/Seller
const deleteSellerProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (product.seller.toString() !== req.seller._id.toString()) {
      return res.status(403).json({ message: 'You do not have permission to delete this product' });
    }

    await product.deleteOne();
    return res.json({ message: 'Product removed successfully' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete product' });
  }
};

module.exports = {
  getSellerProducts,
  createSellerProduct,
  updateSellerProduct,
  deleteSellerProduct,
};