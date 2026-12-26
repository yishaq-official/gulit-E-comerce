const PlatformUpdate = require('../models/platformUpdateModel');

// @desc    Get active platform updates for buyer/seller interfaces
// @route   GET /api/platform/updates?audience=buyer|seller
// @access  Public
const getActivePlatformUpdates = async (req, res) => {
  const audience = String(req.query.audience || '').toLowerCase();
  if (!['buyer', 'seller'].includes(audience)) {
    return res.status(400).json({ message: 'Audience must be buyer or seller' });
  }

  const now = new Date();

  const updates = await PlatformUpdate.aggregate([
    {
      $match: {
        audience,
        isActive: true,
        startAt: { $lte: now },
        $or: [{ endAt: null }, { endAt: { $gte: now } }],
      },
    },
    {
      $addFields: {
        priorityWeight: {
          $switch: {
            branches: [
              { case: { $eq: ['$priority', 'high'] }, then: 3 },
              { case: { $eq: ['$priority', 'medium'] }, then: 2 },
              { case: { $eq: ['$priority', 'low'] }, then: 1 },
            ],
            default: 0,
          },
        },
      },
    },
    { $sort: { priorityWeight: -1, createdAt: -1 } },
    { $limit: 5 },
    {
      $project: {
        title: 1,
        message: 1,
        audience: 1,
        priority: 1,
        startAt: 1,
        endAt: 1,
        createdAt: 1,
      },
    },
  ]);

  return res.json({ updates });
};

module.exports = {
  getActivePlatformUpdates,
};
