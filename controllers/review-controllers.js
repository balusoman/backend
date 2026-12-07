import mongoose from "mongoose";
import Review from "../models/review.js";
import Product from "../models/product.js";
import Order from "../models/order.js";

const addReview = async (req, res) => {
  try {
    const { productId, rating, title, description, customerName, orderId } =
      req.body;

    const review = await Review.create({
      productId: new mongoose.Types.ObjectId(productId),
      orderId: new mongoose.Types.ObjectId(orderId),
      customerName,
      rating,
      title,
      description,
      status: "active",
    });

    await updateProductRating(review.productId);

    res.status(201).json({
      success: true,
      message: "Review added successfully",
      review,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "You have already reviewed this product",
      });
    }

    res.status(500).json({ success: false, message: err.message });
  }
};

const getReviewsByProduct = async (req, res) => {
  try {
    const reviews = await Review.find({
      productId: req.params.productId,
      status: "active",
    })
      .populate("userId", "name")
      .sort({ createdAt: -1 });

    res.json({ success: true, reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const getReviewsByOrderId = async (req, res) => {
  try {
    const { orderId } = req.params;
    let targetOrderId = null;

    if (mongoose.Types.ObjectId.isValid(orderId)) {
      targetOrderId = new mongoose.Types.ObjectId(orderId);
    } else {
      const order = await Order.findOne({ razorpay_order_id: orderId });
      if (order) {
        targetOrderId = order._id;
      }
    }

    if (!targetOrderId) {
      return res.json({ success: true, reviews: [] });
    }

    const reviews = await Review.find({
      orderId: targetOrderId,
    }).sort({ createdAt: -1 });

    res.json({ success: true, reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const deleteReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);

    if (!review)
      return res
        .status(404)
        .json({ success: false, message: "Review not found" });

    await review.deleteOne();
    await updateProductRating(review.productId);

    res.json({ success: true, message: "Review deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

async function updateProductRating(productId) {
  console.log("Updating rating for product:", productId);

  const stats = await Review.aggregate([
    {
      $match: {
        productId: new mongoose.Types.ObjectId(productId),
        status: "active",
      },
    },
    {
      $group: {
        _id: "$productId",
        avgRating: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]);

  await Product.findByIdAndUpdate(
    productId,
    {
      averageRating: stats.length ? Number(stats[0].avgRating.toFixed(1)) : 0,
      reviewCount: stats.length ? stats[0].count : 0,
    },
    { new: true }
  );

  console.log("Rating updated:", stats);
}

// db.reviews.find({ productId: ObjectId("6944e9e3f15b65afdbfa4d66") });
const getReviewsByProductId = async (req, res) => {
  try {
    const reviews = await Review.find({
      productId: req.params.productId,
      status: "active",
    }).sort({ createdAt: -1 });
    res.json({ success: true, reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const getAllReviews = async (req, res) => {
  try {
    const reviews = await Review.find().sort({ createdAt: -1 });
    res.json({ success: true, data: reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const updateReviewStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const review = await Review.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    );
    if (!review) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found" });
    }
    await updateProductRating(review.productId);
    res.json({ success: true, message: "Review status updated", review });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export default {
  addReview,
  getReviewsByProduct,
  getReviewsByOrderId,
  deleteReview,
  getReviewsByProductId,
  getAllReviews,
  updateReviewStatus,
};
