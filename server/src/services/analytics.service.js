import Ticket from '../models/Ticket.js';
import { USER_ROLES } from '../models/User.js';
import { STOPPED_SLA_STATUSES, computeSlaMeta } from '../utils/sla.js';

const toCountMap = (rows, keyField) =>
  rows.map((row) => ({ [keyField]: row._id, count: row.count }));

export const getDashboardAnalytics = async (user) => {
  const now = new Date();

  if (user.role === USER_ROLES.ADMIN) {
    const [result] = await Ticket.aggregate([
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalTickets: { $sum: 1 },
                openTickets: {
                  $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] },
                },
                assignedTickets: {
                  $sum: { $cond: [{ $eq: ['$status', 'Assigned'] }, 1, 0] },
                },
                inProgressTickets: {
                  $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
                },
                resolvedTickets: {
                  $sum: {
                    $cond: [{ $in: ['$status', STOPPED_SLA_STATUSES] }, 1, 0],
                  },
                },
                overdueTickets: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $not: [{ $in: ['$status', STOPPED_SLA_STATUSES] }] },
                          { $lt: ['$slaDeadline', now] },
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
          resolutionStats: [
            {
              $match: {
                resolvedAt: { $ne: null },
              },
            },
            {
              $group: {
                _id: null,
                avgResolutionMs: {
                  $avg: { $subtract: ['$resolvedAt', '$createdAt'] },
                },
              },
            },
          ],
          byPriority: [
            { $group: { _id: '$priority', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ],
          byCategory: [
            { $group: { _id: '$category', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ],
          byStatus: [
            { $group: { _id: '$status', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ],
          engineerWorkload: [
            { $match: { assignedTo: { $ne: null } } },
            {
              $group: {
                _id: '$assignedTo',
                total: { $sum: 1 },
                active: {
                  $sum: {
                    $cond: [{ $not: [{ $in: ['$status', STOPPED_SLA_STATUSES] }] }, 1, 0],
                  },
                },
                resolved: {
                  $sum: {
                    $cond: [{ $in: ['$status', STOPPED_SLA_STATUSES] }, 1, 0],
                  },
                },
                overdue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $not: [{ $in: ['$status', STOPPED_SLA_STATUSES] }] },
                          { $lt: ['$slaDeadline', now] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
            {
              $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'engineer',
              },
            },
            { $unwind: '$engineer' },
            {
              $project: {
                _id: 0,
                engineerId: '$_id',
                name: '$engineer.name',
                email: '$engineer.email',
                total: 1,
                active: 1,
                resolved: 1,
                overdue: 1,
              },
            },
            { $sort: { active: -1, total: -1 } },
          ],
        },
      },
    ]);

    const rawSummary = result.summary[0] || {
      totalTickets: 0,
      openTickets: 0,
      assignedTickets: 0,
      inProgressTickets: 0,
      resolvedTickets: 0,
      overdueTickets: 0,
    };

    const avgMs = result.resolutionStats[0]?.avgResolutionMs || 0;
    const avgResolutionHours = avgMs ? Number((avgMs / (1000 * 60 * 60)).toFixed(2)) : 0;

    return {
      role: user.role,
      summary: {
        totalTickets: rawSummary.totalTickets,
        openTickets: rawSummary.openTickets,
        assignedTickets: rawSummary.assignedTickets,
        inProgressTickets: rawSummary.inProgressTickets,
        resolvedTickets: rawSummary.resolvedTickets,
        overdueTickets: rawSummary.overdueTickets,
        avgResolutionHours,
      },
      byPriority: toCountMap(result.byPriority, 'priority'),
      byCategory: toCountMap(result.byCategory, 'category'),
      byStatus: toCountMap(result.byStatus, 'status'),
      engineerWorkload: result.engineerWorkload,
    };
  }

  if (user.role === USER_ROLES.ENGINEER) {
    const [result] = await Ticket.aggregate([
      { $match: { assignedTo: user._id } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                assignedTickets: { $sum: 1 },
                pendingTickets: {
                  $sum: { $cond: [{ $eq: ['$status', 'Assigned'] }, 1, 0] },
                },
                inProgressTickets: {
                  $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
                },
                resolvedTickets: {
                  $sum: {
                    $cond: [{ $in: ['$status', STOPPED_SLA_STATUSES] }, 1, 0],
                  },
                },
                overdueAssignedTickets: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $not: [{ $in: ['$status', STOPPED_SLA_STATUSES] }] },
                          { $lt: ['$slaDeadline', now] },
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
          byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          recentTickets: [{ $sort: { updatedAt: -1 } }, { $limit: 5 }],
        },
      },
    ]);

    const rawSummary = result.summary[0] || {
      assignedTickets: 0,
      pendingTickets: 0,
      inProgressTickets: 0,
      resolvedTickets: 0,
      overdueAssignedTickets: 0,
    };

    return {
      role: user.role,
      summary: {
        assignedTickets: rawSummary.assignedTickets,
        pendingTickets: rawSummary.pendingTickets,
        inProgressTickets: rawSummary.inProgressTickets,
        resolvedTickets: rawSummary.resolvedTickets,
        overdueAssignedTickets: rawSummary.overdueAssignedTickets,
      },
      byPriority: toCountMap(result.byPriority, 'priority'),
      byStatus: toCountMap(result.byStatus, 'status'),
      recentTickets: result.recentTickets.map((t) => ({
        ...t,
        sla: computeSlaMeta(t, now),
      })),
    };
  }

  // EMPLOYEE dashboard analytics
  const [result] = await Ticket.aggregate([
    { $match: { createdBy: user._id } },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              myTotalTickets: { $sum: 1 },
              openTickets: {
                $sum: {
                  $cond: [{ $not: [{ $in: ['$status', STOPPED_SLA_STATUSES] }] }, 1, 0],
                },
              },
              resolvedTickets: {
                $sum: {
                  $cond: [{ $in: ['$status', STOPPED_SLA_STATUSES] }, 1, 0],
                },
              },
            },
          },
        ],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        recentTickets: [{ $sort: { createdAt: -1 } }, { $limit: 5 }],
      },
    },
  ]);

  const rawSummary = result.summary[0] || {
    myTotalTickets: 0,
    openTickets: 0,
    resolvedTickets: 0,
  };

  return {
    role: user.role,
    summary: {
      myTotalTickets: rawSummary.myTotalTickets,
      openTickets: rawSummary.openTickets,
      resolvedTickets: rawSummary.resolvedTickets,
    },
    byStatus: toCountMap(result.byStatus, 'status'),
    recentTickets: result.recentTickets.map((t) => ({
      ...t,
      sla: computeSlaMeta(t, now),
    })),
  };
};
