import mongoose from "mongoose";
import razorpay from "../utils/razorpay.js";
import crypto from "crypto";

import Order from "../models/order.js";
import Product from "../models/product.js";
import Coupon from "../models/coupon.js";
import { calculateOrderPrice } from "../utils/price-calculator.js";

/**
 * POST /api/payment/create-order
 *
 * Creates a Razorpay order with SERVER-CALCULATED pricing.
 * Only whitelisted fields are extracted from req.body — no spread operator.
 */
const createOrder = async (req, res) => {
  try {
    const {
      items,
      couponCode,
      paymentMethod,
      customerAddress,
      shippingAddress,
      delivery,
      trackingHistory,
    } = req.body;

    // ── Validate required fields ───────────────────────────────
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Order must contain at least one item." });
    }

    if (!paymentMethod || !["UPI", "CARD", "COD"].includes(paymentMethod)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid payment method." });
    }

    if (!customerAddress || !customerAddress.phone) {
      return res
        .status(400)
        .json({ success: false, message: "Customer address with phone is required." });
    }

    // ── Server-side price recalculation ────────────────────────
    // Extract only productId, quantity, size from client items — ignore client prices
    const sanitizedItems = items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      size: item.size,
    }));

    const pricing = await calculateOrderPrice(
      sanitizedItems,
      couponCode || null,
      paymentMethod
    );

    const amountInPaise = Math.round(pricing.totalAmount * 100);

    // ── Create Razorpay order ──────────────────────────────────
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      notes: {
        source: "web",
      },
    });

    // ── Create DB order (PENDING) — whitelisted fields only ────
    const order = await Order.create({
      items: pricing.validatedItems,
      subtotal: pricing.subtotal,
      tax: pricing.tax,
      shipping: pricing.shipping,
      codFee: pricing.codFee,
      discount: pricing.discount,
      couponCode: pricing.couponCode,
      totalAmount: pricing.totalAmount,
      paymentMethod,
      paymentStatus: "pending",
      orderStatus: "Placed",
      razorpay_order_id: razorpayOrder.id,
      customerAddress: customerAddress
        ? {
            name: String(customerAddress.name || "").substring(0, 100),
            phone: String(customerAddress.phone || "").substring(0, 15),
            address: String(customerAddress.address || "").substring(0, 200),
            apartment: String(customerAddress.apartment || "").substring(0, 100),
            city: String(customerAddress.city || "").substring(0, 50),
            state: String(customerAddress.state || "").substring(0, 50),
            pincode: String(customerAddress.pincode || "").substring(0, 10),
          }
        : undefined,
      shippingAddress: shippingAddress
        ? {
            name: String(shippingAddress.name || "").substring(0, 100),
            phone: String(shippingAddress.phone || "").substring(0, 15),
            address: String(shippingAddress.address || "").substring(0, 200),
            apartment: String(shippingAddress.apartment || "").substring(0, 100),
            city: String(shippingAddress.city || "").substring(0, 50),
            state: String(shippingAddress.state || "").substring(0, 50),
            pincode: String(shippingAddress.pincode || "").substring(0, 10),
          }
        : undefined,
      delivery: {
        courier: "",
        trackingNo: "",
        expectedDate: "",
      },
      trackingHistory: Array.isArray(trackingHistory)
        ? trackingHistory.slice(0, 10).map((t) => ({
            status: String(t.status || "").substring(0, 50),
            description: String(t.description || "").substring(0, 200),
            date: String(t.date || "").substring(0, 30),
            time: String(t.time || "").substring(0, 30),
            completed: !!t.completed,
          }))
        : [],
    });

    res.status(201).json({
      success: true,
      orderId: order._id,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
    });
  } catch (error) {
    console.error("createOrder error:", error.message);
    res.status(error.message.includes("stock") || error.message.includes("not found") || error.message.includes("not available") ? 400 : 500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * POST /api/payment/verify-payment
 *
 * Verifies Razorpay signature, cross-checks with Razorpay API,
 * and atomically marks order as paid using findOneAndUpdate.
 */
const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderId,
    } = req.body;

    // ── Validate required fields ───────────────────────────────
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required payment fields." });
    }

    // ── Step 1: Verify HMAC signature ──────────────────────────
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid payment signature." });
    }

    // ── Step 2: Load order and cross-check razorpay_order_id ───
    const order = await Order.findById(orderId);
    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found." });
    }

    // Ensure the razorpay_order_id from the client matches the one stored at order creation
    if (order.razorpay_order_id !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Order ID mismatch. Possible tampering detected.",
      });
    }

    // ── Step 3: Idempotency — skip if already paid ─────────────
    if (order.paymentStatus === "paid") {
      return res.json({
        success: true,
        message: "Payment verified (already processed).",
      });
    }

    if (order.paymentStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This order has been cancelled.",
      });
    }

    // ── Step 4: Cross-verify with Razorpay API ─────────────────
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    if (!payment || payment.status !== "captured") {
      return res.status(400).json({
        success: false,
        message: `Payment not captured. Current status: ${payment?.status || "unknown"}`,
      });
    }

    // Verify the captured amount matches the order amount
    const expectedAmountInPaise = Math.round(order.totalAmount * 100);
    if (payment.amount !== expectedAmountInPaise) {
      console.error(
        `Amount mismatch! Expected: ${expectedAmountInPaise}, Got: ${payment.amount}, Order: ${orderId}`
      );
      return res.status(400).json({
        success: false,
        message: "Payment amount mismatch. Contact support.",
      });
    }

    // ── Step 5: Atomically update order (prevents double-processing) ──
    const updatedOrder = await Order.findOneAndUpdate(
      { _id: orderId, paymentStatus: "pending" },
      {
        $set: {
          razorpay_payment_id,
          paymentStatus: "paid",
          orderStatus: "Placed",
        },
      },
      { new: true }
    );

    if (!updatedOrder) {
      // Another request already processed this order
      return res.json({
        success: true,
        message: "Payment verified (already processed).",
      });
    }

    // ── Step 6: Decrement stock ────────────────────────────────
    const items = updatedOrder.items || [];
    for (const item of items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stockQty: -item.quantity },
      });
    }

    // ── Step 7: Increment coupon usage ─────────────────────────
    if (updatedOrder.couponCode) {
      await Coupon.updateOne(
        { code: updatedOrder.couponCode.toUpperCase() },
        { $inc: { timesUsed: 1 } }
      );
    }

    res.json({ success: true, message: "Payment verified successfully." });
  } catch (error) {
    console.error("verifyPayment error:", error);
    res
      .status(500)
      .json({ success: false, message: "Payment verification failed. Please contact support." });
  }
};

/**
 * POST /api/payment/webhook
 *
 * Handles Razorpay webhook events (server-to-server).
 * This is the authoritative way to confirm payments — handles cases
 * where the user's browser crashes after payment but before /verify-payment.
 */
const webhookHandler = async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error("RAZORPAY_WEBHOOK_SECRET not configured");
      return res.status(500).json({ status: "error" });
    }

    // ── Step 1: Verify webhook signature ───────────────────────
    const signature = req.headers["x-razorpay-signature"];

    if (!signature) {
      return res.status(400).json({ status: "invalid" });
    }

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(JSON.stringify(req.body))
      .digest("hex");

    if (expectedSignature !== signature) {
      console.error("Webhook signature verification failed");
      return res.status(400).json({ status: "invalid signature" });
    }

    // ── Step 2: Process event ──────────────────────────────────
    const event = req.body.event;
    const payload = req.body.payload;

    if (event === "payment.captured") {
      const paymentEntity = payload.payment.entity;
      const razorpayOrderId = paymentEntity.order_id;
      const razorpayPaymentId = paymentEntity.id;
      const capturedAmount = paymentEntity.amount;

      // Find order by razorpay_order_id
      const order = await Order.findOne({ razorpay_order_id: razorpayOrderId });

      if (!order) {
        console.error(`Webhook: Order not found for razorpay_order_id: ${razorpayOrderId}`);
        return res.status(200).json({ status: "order_not_found" });
      }

      // Verify captured amount matches
      const expectedAmountInPaise = Math.round(order.totalAmount * 100);
      if (capturedAmount !== expectedAmountInPaise) {
        console.error(
          `Webhook amount mismatch! Expected: ${expectedAmountInPaise}, Got: ${capturedAmount}`
        );
        return res.status(200).json({ status: "amount_mismatch" });
      }

      // Atomically update (idempotent — only if still pending)
      const updatedOrder = await Order.findOneAndUpdate(
        { _id: order._id, paymentStatus: "pending" },
        {
          $set: {
            razorpay_payment_id: razorpayPaymentId,
            paymentStatus: "paid",
            orderStatus: "Placed",
          },
        },
        { new: true }
      );

      if (updatedOrder) {
        // Decrement stock
        for (const item of updatedOrder.items || []) {
          await Product.findByIdAndUpdate(item.productId, {
            $inc: { stockQty: -item.quantity },
          });
        }

        // Increment coupon usage
        if (updatedOrder.couponCode) {
          await Coupon.updateOne(
            { code: updatedOrder.couponCode.toUpperCase() },
            { $inc: { timesUsed: 1 } }
          );
        }

        console.log(`Webhook: Order ${order._id} marked as paid via webhook.`);
      } else {
        console.log(`Webhook: Order ${order._id} already processed (skipped).`);
      }
    }

    // Always return 200 to Razorpay so it doesn't retry
    res.status(200).json({ status: "ok" });
  } catch (error) {
    console.error("Webhook error:", error);
    // Still return 200 to prevent Razorpay retries on server errors
    res.status(200).json({ status: "error" });
  }
};

/**
 * GET /api/order/:orderId
 *
 * Fetches an order by its razorpay_order_id.
 */
const getOrder = async (req, res) => {
  const { orderId } = req.params;
  try {
    let order = await Order.findOne({ razorpay_order_id: orderId });
    if (!order && mongoose.Types.ObjectId.isValid(orderId)) {
      order = await Order.findById(orderId);
    }
    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    }

    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/payment/cancel-order/:orderId
 *
 * Cancels a PENDING order (soft cancel — not deletion).
 * Only pending orders can be cancelled. Paid orders cannot be cancelled here.
 */
const cancelOrder = async (req, res) => {
  const { orderId } = req.params;

  try {
    // Atomically cancel only if order is still pending
    const order = await Order.findOneAndUpdate(
      { _id: orderId, paymentStatus: "pending" },
      {
        $set: {
          paymentStatus: "cancelled",
          orderStatus: "Cancelled",
        },
      },
      { new: true }
    );

    if (!order) {
      return res.status(400).json({
        success: false,
        message: "Order not found or cannot be cancelled (already paid or processed).",
      });
    }

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully.",
    });
  } catch (error) {
    console.error("cancelOrder error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/payment/delete-order/:orderId  (Admin only — kept for backward compat)
 *
 * Hard-deletes an order and reverses stock/coupon changes if it was paid.
 * Should be protected by admin auth middleware.
 */
const deleteOrder = async (req, res) => {
  const { orderId } = req.params;

  try {
    const order = await Order.findById(orderId);
    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    }

    // Only restore stock/coupon if the order was already paid
    if (order.paymentStatus === "paid") {
      const items = order.items || [];
      for (const item of items) {
        await Product.findByIdAndUpdate(item.productId, {
          $inc: {
            stockQty: +item.quantity,
          },
        });
      }

      if (order.couponCode) {
        await Coupon.updateOne(
          { code: order.couponCode.toUpperCase() },
          { $inc: { timesUsed: -1 } }
        );
      }
    }

    await Order.findByIdAndDelete(orderId);

    res
      .status(200)
      .json({ success: true, message: "Order deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export default {
  createOrder,
  verifyPayment,
  webhookHandler,
  getOrder,
  cancelOrder,
  deleteOrder,
};
