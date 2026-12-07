import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    items: [
      {
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        name: String,
        price: Number,
        quantity: Number,
        model: String,
        size: String,
        image: String,
      },
    ],

    subtotal: Number,
    tax: Number,
    shipping: Number,
    codFee: {
      type: Number,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    couponCode: {
      type: String,
      default: null,
    },
    totalAmount: {
      type: Number,
      required: true,
    },

    paymentMethod: {
      type: String,
      enum: ["COD", "UPI", "CARD"],
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled"],
      default: "pending",
    },

    /* ✅ Razorpay Fields */
    razorpay_order_id: {
      type: String,
      default: null,
      index: true,
    },

    razorpay_payment_id: {
      type: String,
      default: null,
    },

    orderStatus: { type: String, enum: ["Placed", "Processing", "Shipped", "Delivered", "Cancelled", "Returned"], default: "Placed" },

    returnReason: { type: String, default: null },
    returnComments: { type: String, default: null },
    returnRequestedAt: { type: Date, default: null },

    shippingAddress: {
      name: String,
      phone: String,
      address: String,
      city: String,
      apartment: String,
      state: String,
      pincode: String,
    },
    customerAddress: {
      name: String,
      phone: String,
      address: String,
      city: String,
      apartment: String,
      state: String,
      pincode: String,
    },
    delivery: {
      courier: { type: String },
      trackingNo: { type: String },
      expectedDate: { type: String },
    },
    trackingHistory: [
      {
        status: { type: String },
        description: { type: String },
        date: { type: String },
        time: { type: String },
        completed: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

const Order = mongoose.model("Order", OrderSchema);

export default Order;
