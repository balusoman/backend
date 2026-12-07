import express from "express";
import bodyParser from "body-parser";
import mongoose from "mongoose";

import frontendRoutes from "./routes/frontend-routes.js";
import adminRoutes from "./routes/admin-routes.js";
import paymentRoutes from "./routes/payment-routes.js";
import authRoutes from "./routes/auth-routes.js";
import verifyToken from "./middleware/verify-token.js";
import otpRoutes from "./routes/otp-routes.js";

const app = express();

/**
 * MongoDB connection
 */
mongoose
  .connect(process.env.DB_URL)
  .then(() => console.log("Connected to database!"))
  .catch((err) => console.error("Database connection failed!", err));

/**
 * Middlewares
 */
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

/**
 * CORS
 */
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization",
  );
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );

  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

/**
 * Health check
 */
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "production",
  });
});

/**
 * Routes
 */
app.use("/api/payment", paymentRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", verifyToken, adminRoutes);
app.use("/api", frontendRoutes);
app.use("/api/otp", otpRoutes);

export default app;
