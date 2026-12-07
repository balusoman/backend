import mongoose from "mongoose";

const ReviewSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      enum: [1, 2, 3, 4, 5], // full stars only
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    isVerifiedPurchase: {
      type: Boolean,
      default: true,
    },

    status: {
      type: String,
      enum: ["active", "hidden", "reported"],
      default: "active",
    },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

ReviewSchema.index({ productId: 1, orderId: 1 }, { unique: true });

const Review = mongoose.model("Review", ReviewSchema);

export default Review;
