import Asset from '../models/Asset.js';
import Incident from '../models/Incident.js';

export const getAssetAnalytics = async () => {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [assetAgg, topIncidentAssets] = await Promise.all([
    Asset.aggregate([
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalAssets: { $sum: 1 },
                inStock: { $sum: { $cond: [{ $eq: ['$status', 'In Stock'] }, 1, 0] } },
                assigned: { $sum: { $cond: [{ $eq: ['$status', 'Assigned'] }, 1, 0] } },
                inMaintenance: { $sum: { $cond: [{ $eq: ['$status', 'In Maintenance'] }, 1, 0] } },
                retired: { $sum: { $cond: [{ $eq: ['$status', 'Retired'] }, 1, 0] } },
                warrantyExpiringSoon: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$purchaseInfo.warrantyExpiryDate', null] },
                          { $gte: ['$purchaseInfo.warrantyExpiryDate', now] },
                          { $lte: ['$purchaseInfo.warrantyExpiryDate', in30Days] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          byType: [{ $group: { _id: '$assetType', count: { $sum: 1 } } }],
          byCategory: [
            { $group: { _id: '$category', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ],
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        },
      },
    ]),
    Incident.aggregate([
      { $match: { relatedAsset: { $ne: null } } },
      { $group: { _id: '$relatedAsset', incidentCount: { $sum: 1 } } },
      { $sort: { incidentCount: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'assets',
          localField: '_id',
          foreignField: '_id',
          as: 'asset',
        },
      },
      { $unwind: '$asset' },
      {
        $project: {
          _id: 0,
          assetId: '$_id',
          assetTag: '$asset.assetTag',
          name: '$asset.name',
          incidentCount: 1,
        },
      },
    ]),
  ]);

  const raw = assetAgg[0] || {};
  return {
    summary: raw.summary?.[0] || {
      totalAssets: 0,
      inStock: 0,
      assigned: 0,
      inMaintenance: 0,
      retired: 0,
      warrantyExpiringSoon: 0,
    },
    byType: (raw.byType || []).map((r) => ({ assetType: r._id, count: r.count })),
    byCategory: (raw.byCategory || []).map((r) => ({ category: r._id, count: r.count })),
    byStatus: (raw.byStatus || []).map((r) => ({ status: r._id, count: r.count })),
    topIncidentAssets,
  };
};
