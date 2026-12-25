import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User, { USER_ROLES } from '../models/User.js';
import { isStrongPassword } from '../validators/auth.validator.js';

const seedAdmin = async () => {
  const name = (process.env.ADMIN_NAME || '').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!name || !email || !password) {
    throw new Error('ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in environment variables.');
  }

  if (!isStrongPassword(password)) {
    throw new Error(
      'ADMIN_PASSWORD must be at least 8 characters (max 72 bytes) and include uppercase, lowercase, a number, and a special character.'
    );
  }

  await connectDB();

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== USER_ROLES.ADMIN) {
      throw new Error(
        `Cannot seed ADMIN: account ${email} already exists with role ${existing.role}.`
      );
    }
    console.log(`Admin user already exists for ${email} (id: ${existing._id}). Skipping.`);
    return;
  }

  const admin = await User.create({
    name,
    email,
    password,
    role: USER_ROLES.ADMIN,
    isActive: true,
  });

  console.log(`Initial ADMIN created: ${admin.email} (id: ${admin._id})`);
};

seedAdmin()
  .catch((error) => {
    console.error('Admin seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
