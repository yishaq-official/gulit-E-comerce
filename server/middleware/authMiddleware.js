const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Seller = require('../models/sellerModel');

// 🛡️ 1. Protect Route (Verify Token)
const protect = async (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer ')
    ) {
        token = req.headers.authorization.split(' ')[1]?.trim();
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Enforce principal-type scoping so seller tokens cannot access user/admin routes
        if (decoded.typ !== 'user') {
            return res.status(401).json({ message: 'Not authorized, invalid token type' });
        }

        req.user = await User.findById(decoded.id).select('-password');
        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized, user not found' });
        }

        return next();
    } catch (error) {
        return res.status(401).json({ message: 'Not authorized, token failed' });
    }
};

// 👑 2. Admin Only Middleware
const admin = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        return next();
    }
    return res.status(403).json({ message: 'Not authorized as an admin' });
};

// 🏪 3. Seller Only Middleware
// const seller = (req, res, next) => {
//     if (req.user && (req.user.role === 'seller')) {
//         next();
//     } else {
//         res.status(401).json({ message: 'Not authorized as a seller' });
//     }
// };



// @desc    Middleware to protect Seller routes
const protectSeller = async (req, res, next) => {
  let token;

  // 1. Look for the Bearer token in the Authorization header (from apiSlice)
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1]?.trim();
  } 
  // 2. Fallback to cookies (if you ever change your frontend auth method)
  else if (req.cookies && req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (decoded.typ !== 'seller') {
        return res.status(401).json({ message: 'Not authorized, invalid token type' });
      }

      // Find the seller in the database
      req.seller = await Seller.findById(decoded.id).select('-password');

      if (!req.seller) {
        return res.status(401).json({ message: 'Not authorized, seller not found' });
      }

      // 🛡️ Security Check: Ensure they are approved and active
      if (!req.seller.isActive) {
        return res.status(401).json({ message: 'Not authorized, account suspended' });
      }
      if (!req.seller.isApproved) {
        return res.status(401).json({ message: 'Not authorized, account pending approval' });
      }

      return next();
    } catch (error) {
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  } else {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};

module.exports = { protect, admin, protectSeller };
