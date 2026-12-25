import * as analyticsService from '../services/analytics.service.js';

export const getDashboard = async (req, res, next) => {
  try {
    const analytics = await analyticsService.getDashboardAnalytics(req.user);
    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
};
