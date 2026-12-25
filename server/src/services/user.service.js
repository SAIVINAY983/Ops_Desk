import User from '../models/User.js';

export const getAllUsers = async () => User.find().sort({ createdAt: -1 });
