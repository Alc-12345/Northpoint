import { pathToFileURL } from "node:url";

import { createServer } from "node:http";
import workspaceRoutes from "./routes/workspaceRoutes.js";
import monitoringRoutes from "./routes/monitoringRoutes.js";
import { attachMonitoringSocket } from "./services/monitoringSocket.js";

import invoiceRoutes from "./routes/invoiceRoutes.js";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";

import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import clientRoutes from "./routes/clientRoutes.js";
import employeeRoutes from "./routes/employeeRoutes.js";
import etlRoutes from "./routes/etlRoutes.js";
import hrDocumentRoutes from "./routes/hrDocumentRoutes.js";
import lockerRoutes from "./routes/lockerRoutes.js";
import hrRoutes from "./routes/hrRoutes.js";
import leadRoutes from "./routes/leadRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import trainingRoutes from "./routes/trainingRoutes.js";
import practiceLabRoutes from "./routes/practiceLabRoutes.js";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";

dotenv.config({ path: new URL("./.env", import.meta.url) });

const app = express();
const PORT = process.env.PORT || 5001;

const defaultDevOrigins =
  process.env.NODE_ENV === "production"
    ? []
    : ["http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5174"];

const clientUrls = Array.from(
  new Set([
    ...(process.env.CLIENT_URL || "http://localhost:5173")
      .split(",")
      .map((url) => url.trim().replace(/\/+$/, ""))
      .filter(Boolean),
    ...defaultDevOrigins,
  ])
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      const isAllowed = clientUrls.some(
        (u) => u === "*" || u === normalized
      );
      if (isAllowed) {
        return callback(null, origin);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.json({ message: "ALC API is running" });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/invoices", invoiceRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/etl", etlRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/hr/locker", lockerRoutes);
app.use("/api/hr", hrRoutes);
app.use("/api/hr/documents", hrDocumentRoutes);
app.use("/api/training", trainingRoutes);
app.use("/api/training/practice", practiceLabRoutes);

app.use("/api/workspace", workspaceRoutes);
app.use("/api", monitoringRoutes);

app.use(notFound);
app.use(errorHandler);

export const startServer = async () => {
  if (process.env.NODE_ENV === "production" && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) throw new Error("Production requires a JWT_SECRET with at least 32 characters");
  await connectDB();

  const server = createServer(app);
  attachMonitoringSocket(server);
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
  return server;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch((error) => {
    console.error(`MongoDB connection failed: ${error.message}`);
    process.exit(1);
  });
}

export default app;
