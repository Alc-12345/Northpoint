import express from "express";

import { createUser, deleteUser, listUsers, login, register } from "../controllers/authController.js";
import { logoutHandler } from "./monitoringRoutes.js";
import { protect, optionalAuth, requireAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", optionalAuth, register);
router.post("/login", login);
router.post("/logout", protect, logoutHandler);
router.get("/users", protect, requireAdmin, listUsers);
router.post("/users", protect, requireAdmin, createUser);
router.delete("/users/:id", protect, requireAdmin, deleteUser);

export default router;
