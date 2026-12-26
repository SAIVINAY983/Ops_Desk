import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import User, { USER_ROLES } from '../models/User.js';
import Asset from '../models/Asset.js';
import AssetHistory from '../models/AssetHistory.js';
import AssetMaintenance from '../models/AssetMaintenance.js';
import Ticket from '../models/Ticket.js';
import Comment from '../models/Comment.js';
import TicketActivity from '../models/TicketActivity.js';
import Incident from '../models/Incident.js';
import IncidentActivity from '../models/IncidentActivity.js';
import Feedback from '../models/Feedback.js';
import Notification from '../models/Notification.js';
import { isStrongPassword } from '../validators/auth.validator.js';

dotenv.config();

const ensureDemoUser = async ({ name, email, password, role }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== role) {
      throw new Error(
        `Cannot seed ${role} demo user: ${email} already exists with role ${existing.role}.`
      );
    }
    return { user: existing, created: false };
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    isActive: true,
  });
  return { user, created: true };
};

export const seedDemo = async ({ skipConnect = false } = {}) => {
  if (process.env.DEMO_MONGODB_URI && process.env.DEMO_MONGODB_URI.trim()) {
    process.env.MONGODB_URI = process.env.DEMO_MONGODB_URI.trim();
  }

  const specs = [
    {
      name: (process.env.DEMO_EMPLOYEE_NAME || 'Demo Employee').trim(),
      email: (process.env.DEMO_EMPLOYEE_EMAIL || '').trim().toLowerCase(),
      password: process.env.DEMO_EMPLOYEE_PASSWORD || '',
      role: USER_ROLES.EMPLOYEE,
    },
    {
      name: (process.env.DEMO_ENGINEER_NAME || 'Demo Support Engineer').trim(),
      email: (process.env.DEMO_ENGINEER_EMAIL || '').trim().toLowerCase(),
      password: process.env.DEMO_ENGINEER_PASSWORD || '',
      role: USER_ROLES.ENGINEER,
    },
    {
      name: (process.env.DEMO_ADMIN_NAME || 'Demo Administrator').trim(),
      email: (process.env.DEMO_ADMIN_EMAIL || '').trim().toLowerCase(),
      password: process.env.DEMO_ADMIN_PASSWORD || '',
      role: USER_ROLES.ADMIN,
    },
  ];

  for (const spec of specs) {
    if (!spec.name || !spec.email || !spec.password) {
      throw new Error(
        `Missing demo credentials for ${spec.role}. Set DEMO_${spec.role}_EMAIL and DEMO_${spec.role}_PASSWORD.`
      );
    }
    if (!isStrongPassword(spec.password)) {
      throw new Error(
        `DEMO_${spec.role}_PASSWORD must be at least 8 characters (max 72 bytes) with upper, lower, number, and symbol.`
      );
    }
  }

  if (!skipConnect) {
    await connectDB();
  }

  const summary = {
    database: mongoose.connection.name,
    users: { created: 0, skipped: 0 },
    assets: { created: 0, skipped: 0 },
    tickets: { created: 0, skipped: 0 },
    incidents: { created: 0, skipped: 0 },
    feedback: { created: 0, skipped: 0 },
    notifications: { created: 0, skipped: 0 },
  };

  const empRes = await ensureDemoUser(specs[0]);
  const engRes = await ensureDemoUser(specs[1]);
  const admRes = await ensureDemoUser(specs[2]);

  for (const r of [empRes, engRes, admRes]) {
    if (r.created) summary.users.created += 1;
    else summary.users.skipped += 1;
  }

  const emp = empRes.user;
  const eng = engRes.user;
  const adm = admRes.user;
  const now = new Date();

  // 1. Demo CMDB Assets
  let asset1 = await Asset.findOne({ assetTag: 'AST-DEMO-01' });
  if (!asset1) {
    asset1 = await Asset.create({
      assetTag: 'AST-DEMO-01',
      name: 'MacBook Pro 14 (M3)',
      assetType: 'Hardware',
      category: 'Laptop',
      manufacturer: 'Apple',
      model: 'MacBook Pro 14',
      serialNumber: 'SN-DEMO-MBP-01',
      status: 'Assigned',
      assignedTo: emp._id,
      createdBy: adm._id,
    });
    await AssetHistory.create({
      asset: asset1._id,
      performedBy: adm._id,
      action: 'ASSET_ASSIGNED',
      previousOwner: null,
      newOwner: emp._id,
      previousStatus: 'In Stock',
      newStatus: 'Assigned',
      notes: 'Assigned to Demo Employee for onboarding.',
    });
    summary.assets.created += 1;
  } else {
    summary.assets.skipped += 1;
  }

  let asset2 = await Asset.findOne({ assetTag: 'AST-DEMO-02' });
  if (!asset2) {
    asset2 = await Asset.create({
      assetTag: 'AST-DEMO-02',
      name: 'Cisco AnyConnect VPN Gateway',
      assetType: 'Hardware',
      category: 'Network',
      manufacturer: 'Cisco',
      model: 'ASA-5516',
      serialNumber: 'SN-DEMO-CISCO-02',
      status: 'In Maintenance',
      dependencies: [asset1._id],
      createdBy: adm._id,
    });
    await AssetMaintenance.create({
      asset: asset2._id,
      performedBy: eng._id,
      maintenanceType: 'Preventive',
      summary: 'Firmware and TLS certificate verification.',
      cost: 0,
      performedAt: now,
    });
    summary.assets.created += 1;
  } else {
    summary.assets.skipped += 1;
  }

  // 2. Demo Tickets
  const ticketDefs = [
    {
      ticketNumber: 'OPS-DEMO-01',
      title: 'VPN Gateway Timeout on Corporate Wi-Fi',
      description: 'AnyConnect tunnel drops every 10 minutes on MacBook Pro.',
      category: 'Network',
      priority: 'Critical',
      status: 'In Progress',
      createdBy: emp._id,
      assignedTo: eng._id,
      relatedAsset: asset2._id,
      slaDeadline: new Date(now.getTime() + 90 * 60 * 1000),
      comment: 'Inspecting VPN concentrator TLS handshake logs.',
    },
    {
      ticketNumber: 'OPS-DEMO-02',
      title: 'Okta SSO MFA Enrollment Request',
      description: 'Need MFA token reset after device replacement.',
      category: 'Access',
      priority: 'High',
      status: 'Assigned',
      createdBy: emp._id,
      assignedTo: eng._id,
      slaDeadline: new Date(now.getTime() + 6 * 3600 * 1000),
    },
    {
      ticketNumber: 'OPS-DEMO-03',
      title: 'IDE License Activation for Workstation',
      description: 'Requesting seat activation for developer IDE.',
      category: 'Software',
      priority: 'Medium',
      status: 'Resolved',
      createdBy: emp._id,
      assignedTo: eng._id,
      resolutionNotes: 'Assigned enterprise license seat and verified activation.',
      resolvedAt: now,
      slaDeadline: new Date(now.getTime() + 24 * 3600 * 1000),
    },
    {
      ticketNumber: 'OPS-DEMO-04',
      title: 'USB-C Dual Monitor Flicker',
      description: 'External display flickers when connected through office dock.',
      category: 'Hardware',
      priority: 'Low',
      status: 'Open',
      createdBy: emp._id,
      relatedAsset: asset1._id,
      slaDeadline: new Date(now.getTime() + 48 * 3600 * 1000),
    },
  ];

  let demoTicket1 = null;
  let demoTicket3 = null;

  for (const def of ticketDefs) {
    let ticket = await Ticket.findOne({ ticketNumber: def.ticketNumber });
    if (!ticket) {
      const { comment, ...payload } = def;
      ticket = await Ticket.create(payload);
      await TicketActivity.create({
        ticket: ticket._id,
        performedBy: emp._id,
        action: 'TICKET_CREATED',
        previousValue: null,
        newValue: ticket.status,
      });
      if (comment) {
        await Comment.create({
          ticket: ticket._id,
          author: eng._id,
          message: comment,
        });
      }
      summary.tickets.created += 1;
    } else {
      summary.tickets.skipped += 1;
    }

    if (def.ticketNumber === 'OPS-DEMO-01') demoTicket1 = ticket;
    if (def.ticketNumber === 'OPS-DEMO-03') demoTicket3 = ticket;
  }

  // 3. Demo Incident linked to OPS-DEMO-01 & AST-DEMO-02
  let demoIncident = await Incident.findOne({ incidentNumber: 'INC-DEMO-01' });
  if (!demoIncident && demoTicket1) {
    demoIncident = await Incident.create({
      incidentNumber: 'INC-DEMO-01',
      title: 'Corporate VPN Concentrator Degradation',
      description: 'Packet loss and handshake timeouts impacting remote connections.',
      classification: 'Incident',
      impact: 'High',
      urgency: 'High',
      priority: 'Critical',
      status: 'Investigating',
      isMajorIncident: true,
      commander: eng._id,
      owner: eng._id,
      createdBy: adm._id,
      linkedTickets: [demoTicket1._id],
      relatedAsset: asset2._id,
      slaDeadline: new Date(now.getTime() + 2 * 3600 * 1000),
    });
    await Ticket.updateOne(
      { _id: demoTicket1._id, linkedIncident: null },
      { $set: { linkedIncident: demoIncident._id } }
    );
    await IncidentActivity.create({
      incident: demoIncident._id,
      performedBy: adm._id,
      action: 'INCIDENT_CREATED',
      previousValue: null,
      newValue: 'Investigating',
    });
    summary.incidents.created += 1;
  } else if (demoIncident) {
    summary.incidents.skipped += 1;
  }

  // 4. Demo Feedback on resolved OPS-DEMO-03
  if (demoTicket3) {
    const existingFb = await Feedback.findOne({ ticket: demoTicket3._id });
    if (!existingFb) {
      await Feedback.create({
        ticket: demoTicket3._id,
        submittedBy: emp._id,
        rating: 5,
        comment: 'Fast turnaround and clear resolution notes.',
      });
      summary.feedback.created += 1;
    } else {
      summary.feedback.skipped += 1;
    }
  }

  // 5. Demo Notification for Engineer
  if (demoTicket1) {
    const existingNotif = await Notification.findOne({
      recipient: eng._id,
      targetType: 'Ticket',
      targetId: demoTicket1._id,
      type: 'SLA_APPROACHING',
    });
    if (!existingNotif) {
      await Notification.create({
        recipient: eng._id,
        title: 'SLA Approaching: OPS-DEMO-01',
        message: 'Critical ticket OPS-DEMO-01 is approaching its SLA deadline.',
        type: 'SLA_APPROACHING',
        targetType: 'Ticket',
        targetId: demoTicket1._id,
      });
      summary.notifications.created += 1;
    } else {
      summary.notifications.skipped += 1;
    }
  }

  console.log('Demo seed completed:', JSON.stringify(summary));
};

const isCliEntry =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntry) {
  seedDemo()
    .catch((error) => {
      console.error('Demo seeding failed:', error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    });
}
