import jwt from "jsonwebtoken";

import Employee from "../models/Employee.js";
import { checkIn } from "../services/monitoring.js";
import User from "../models/User.js";

const allowedRoles = ["superadmin", "admin", "trainer", "student", "hr", "employee", "client"];
const panelCreatableRoles = ["admin", "employee", "client", "trainer", "student"];
const getJwtSecret = () => process.env.JWT_SECRET || "dev_jwt_secret_change_me";

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role, version: user.tokenVersion || 0 }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

const authResponse = (user) => ({
  user,
  token: signToken(user),
});

const canCreateSuperadmin = async (req) => {
  const superadminExists = await User.exists({ role: "superadmin" });

  if (!superadminExists) {
    return true;
  }

  const setupKey = process.env.SUPERADMIN_REGISTER_KEY;
  return Boolean(setupKey && req.headers["x-superadmin-key"] === setupKey);
};

export const register = async (req, res) => {
  const { name, email, password, role } = req.body;
  const normalizedRole = role?.toLowerCase();

  if (!allowedRoles.includes(normalizedRole)) {
    res.status(400);
    throw new Error("Role must be superadmin, admin, trainer, student, hr, employee, or client");
  }

  if (!password || password.length < 6) {
    res.status(400);
    throw new Error("Password must be at least 6 characters");
  }

  if (normalizedRole === "superadmin") {
    const isAllowed = await canCreateSuperadmin(req);

    if (!isAllowed) {
      res.status(403);
      throw new Error("Superadmin can only be created by backend setup");
    }
  } else if (req.user?.role !== "superadmin") {
    res.status(403);
    throw new Error("Only superadmin can create user accounts");
  }

  const user = new User({
    name,
    email,
    role: normalizedRole,
    createdBy: normalizedRole === "superadmin" ? null : req.user._id,
  });
  user.setPassword(password);

  await user.save();

  res.status(201).json(authResponse(user));
};

export const login = async (req, res) => {
  const { email, identifier, username, clientId, employeeId, password } = req.body;
  const loginId = email || identifier || username || clientId || employeeId;

  if (typeof loginId !== "string" || !loginId.trim() || typeof password !== "string" || !password) {
    res.status(400);
    throw new Error("Login ID and password are required");
  }

  const login = loginId.trim().toLowerCase();
  const user = await User.findOne({
    $or: [{ email: login }, { username: login }],
  })
    .select("+passwordHash +passwordSalt")
    .exec();

  if (!user || !user.matchPassword(password)) {
    res.status(401);
    throw new Error("Invalid login ID or password");
  }

  if(user.role === "employee") {
    const employee = await Employee.findOne({user:user._id});
    if(employee && employee.status !== "Resigned") {
      let timezone=req.body.timezone || "UTC";
      try { new Intl.DateTimeFormat("en",{timeZone:timezone}); } catch { timezone="UTC"; }
      await checkIn(employee,timezone);
    }
  }
  res.json(authResponse(user));
};

export const listUsers = async (req, res) => {
  const users = await User.find()
    .select("name username email role createdAt")
    .sort({ createdAt: -1 });
  res.json(users);
};

export const createUser = async (req, res) => {
  const { name, userId, username, email, password, role } = req.body;
  const normalizedRole = role?.trim().toLowerCase();
  const normalizedUsername = (userId || username || "").trim().toLowerCase();

  if (!normalizedUsername || normalizedUsername.length < 3) {
    res.status(400);
    throw new Error("User ID must be at least 3 characters");
  }

  if (/\s/.test(normalizedUsername)) {
    res.status(400);
    throw new Error("User ID cannot contain spaces");
  }

  if (!panelCreatableRoles.includes(normalizedRole)) {
    res.status(400);
    throw new Error("Role must be admin, employee, client, trainer, or student");
  }

  if (typeof password !== "string" || password.length < 6) {
    res.status(400);
    throw new Error("Password must be at least 6 characters");
  }

  const normalizedEmail = (email || "").trim().toLowerCase() || `${normalizedUsername}@alc.local`;
  const existing = await User.exists({
    $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
  });

  if (existing) {
    res.status(409);
    throw new Error("User ID or Email already exists");
  }

  const user = new User({
    name: (name || "").trim() || normalizedUsername,
    username: normalizedUsername,
    email: normalizedEmail,
    role: normalizedRole,
    createdBy: req.user._id,
  });
  user.setPassword(password);
  await user.save();

  res.status(201).json({
    _id: user._id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  });
};

export const deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  if (String(user._id) === String(req.user._id)) {
    res.status(400);
    throw new Error("You cannot delete your own account");
  }
  if (user.role === "superadmin") {
    res.status(403);
    throw new Error("Superadmin accounts cannot be deleted");
  }

  await user.deleteOne();
  res.json({ message: "User deleted" });
};
