import express from "express";
import paymentController from "../controllers/payment-controllers.js";

const router = express.Router();

// ── Rate limiter for order creation (prevents order-spam) ──────
const orderCreationLimiter = (() => {
  const requests = new Map(); // ip -> { count, resetTime }
  const WINDOW_MS = 60 * 1000; // 1 minute
  const MAX_REQUESTS = 10; // max 10 orders per minute per IP

  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const entry = requests.get(ip);

    if (!entry || now > entry.resetTime) {
      requests.set(ip, { count: 1, resetTime: now + WINDOW_MS });
      return next();
    }

    if (entry.count >= MAX_REQUESTS) {
      return res.status(429).json({
        success: false,
        message: "Too many order requests. Please try again later.",
      });
    }

    entry.count++;
    next();
  };
})();

router.post("/create-order", orderCreationLimiter, paymentController.createOrder);
router.post("/verify-payment", paymentController.verifyPayment);
router.post("/cancel-order/:orderId", paymentController.cancelOrder);
router.post("/webhook", paymentController.webhookHandler);

// Keep delete-order for admin backward compatibility
// (should be protected by admin auth in a future iteration)
router.delete("/delete-order/:orderId", paymentController.deleteOrder);

export default router;
