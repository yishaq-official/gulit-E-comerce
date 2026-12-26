const User = require('../models/userModel');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { verifyGoogleCredential, normalizeNameFromEmail } = require('../utils/googleAuth');
const { sendEmail } = require('../utils/emailService');

// 🔒 Helper function to generate JWT Token
const generateToken = (id, typ = 'user') => {
    return jwt.sign({ id, typ }, process.env.JWT_SECRET, {
        expiresIn: '30d', // Token expires in 30 days
    });
};

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

// @desc    Register a new user
// @route   POST /api/users/register
// @access  Public
const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const normalizedEmail = normalizeEmail(email);

        // 1. Check if all fields are present
        if (!name || !normalizedEmail || !password) {
            return res.status(400).json({ message: 'Please add all fields' });
        }

        if (String(password).length < 8) {
            return res.status(400).json({ message: 'Password must be at least 8 characters' });
        }

        // 2. Check if user already exists
        const userExists = await User.findOne({ email: normalizedEmail });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Public self-registration is strictly restricted to buyer accounts.
        const user = await User.create({
            name: String(name).trim(),
            email: normalizedEmail,
            password,
            role: 'buyer',
        });

        if (user) {
            res.status(201).json({
                _id: user.id,
                name: user.name,
                email: user.email,
                role: user.role || 'buyer',
                token: generateToken(user._id, 'user'), // Send the token immediately
            });
        } else {
            res.status(400).json({ message: 'Invalid user data' });
        }
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({ message: 'User already exists' });
        }
        console.log(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Authenticate a user (Login)
// @route   POST /api/users/login
// @access  Public
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        const normalizedEmail = normalizeEmail(email);

        // 1. Check for user email
        const user = await User.findOne({ email: normalizedEmail });

        // 2. Check password
        if (user && (await bcrypt.compare(password, user.password))) {
            res.json({
                _id: user.id,
                name: user.name,
                email: user.email,
                role: user.role || 'buyer',
                token: generateToken(user._id, 'user'),
            });
        } else {
            res.status(400).json({ message: 'Invalid credentials' });
        }
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Authenticate/Register user with Google
// @route   POST /api/users/google
// @access  Public
const googleAuthUser = async (req, res) => {
    try {
        const { credential } = req.body;
        const { email, name, googleId } = await verifyGoogleCredential(credential);

        let user = await User.findOne({ email });

        if (!user) {
            user = await User.create({
                name: name || normalizeNameFromEmail(email),
                email,
                password: crypto.randomBytes(24).toString('hex'),
                role: 'buyer',
                googleId,
            });
        } else if (!user.googleId) {
            user.googleId = googleId;
            if (!user.name) user.name = name || normalizeNameFromEmail(email);
            await user.save();
        }

        return res.json({
            _id: user.id,
            name: user.name,
            email: user.email,
            role: user.role || 'buyer',
            token: generateToken(user._id, 'user'),
        });
    } catch (error) {
        return res.status(401).json({ message: error.message || 'Google authentication failed' });
    }
};


const logoutUser = (req, res) => {
    // If you were using cookies, you would clear them here:
    // res.cookie('jwt', '', { httpOnly: true, expires: new Date(0) });
    
    res.status(200).json({ message: 'Logged out successfully' });
};

// @desc    Buyer forgot password
// @route   POST /api/users/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
    const { email } = req.body;
    if (!email) {
        return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email: normalizeEmail(email) });
    if (!user || user.role !== 'buyer') {
        return res.json({ message: 'If the account exists, reset instructions have been sent.' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 1000 * 60 * 30);
    await user.save();

    const baseResetUrl = process.env.BUYER_RESET_URL || 'http://localhost:5173/reset-password';
    const resetUrl = `${baseResetUrl}/${rawToken}`;

    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
        <h2>Password Reset</h2>
        <p>You requested a password reset for your Gulit account.</p>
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
            to: user.email,
            subject: 'Gulit Password Reset',
            html,
        });
    } catch (error) {
        user.resetPasswordToken = '';
        user.resetPasswordExpires = undefined;
        await user.save();
        console.error('Buyer password reset email failed:', error.message);
        return res.status(500).json({ message: 'Failed to send reset email. Please try again later.' });
    }

    return res.json({
        message: 'If the account exists, reset instructions have been sent.',
    });
};

// @desc    Buyer reset password
// @route   POST /api/users/reset-password/:token
// @access  Public
const resetPassword = async (req, res) => {
    const { token } = req.params;
    const { password } = req.body;

    if (!token || !password) {
        return res.status(400).json({ message: 'Token and new password are required' });
    }
    if (String(password).length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: new Date() },
        role: 'buyer',
    });

    if (!user) {
        return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    user.password = password;
    user.resetPasswordToken = '';
    user.resetPasswordExpires = undefined;
    await user.save();

    return res.json({ message: 'Password reset successful' });
};



const updateUserProfile = async (req, res) => {
    try {
        // req.user is already there because of the 'protect' middleware
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update fields OR keep existing ones
        user.name = req.body.name ? String(req.body.name).trim() : user.name;
        user.email = req.body.email ? normalizeEmail(req.body.email) : user.email;

        // Only hash/update password if the user actually sent a new one
        if (req.body.password) {
            if (String(req.body.password).length < 8) {
                return res.status(400).json({ message: 'Password must be at least 8 characters' });
            }
            user.password = req.body.password;
            // Note: Your User model's "pre-save" hook will automatically hash this!
        }

        const updatedUser = await user.save();

        // Send back the fresh data (so the frontend updates immediately)
        return res.json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role || 'buyer',
        });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({ message: 'Email is already in use' });
        }
        console.error(error);
        return res.status(500).json({ message: 'Server Error' });
    }
};



module.exports = {
    generateToken,
    registerUser,
    loginUser,
    googleAuthUser,
    forgotPassword,
    resetPassword,
    logoutUser,
    updateUserProfile,
};
