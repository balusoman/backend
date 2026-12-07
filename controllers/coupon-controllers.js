import Coupon from "../models/coupon.js";

const parseDate = (d) => {
  if (!d) return null;
  const dateObj = new Date(d);
  return isNaN(dateObj.getTime()) ? null : dateObj;
};

// Admin: Create Coupon
const createCoupon = async (req, res) => {
  try {
    const {
      code,
      discountType,
      discountValue,
      minPurchaseAmount,
      minOrderAmount,
      maxDiscount,
      startDate,
      expiryDate,
      usageLimit,
      isActive,
      status,
      description,
    } = req.body;

    const existingCoupon = await Coupon.findOne({ code: code.toUpperCase().trim() });
    if (existingCoupon) {
      return res.status(400).json({ success: false, message: "Coupon code already exists" });
    }

    const minAmt =
      minPurchaseAmount !== undefined
        ? Number(minPurchaseAmount)
        : minOrderAmount !== undefined
        ? Number(minOrderAmount)
        : 0;

    const activeBool =
      isActive !== undefined
        ? Boolean(isActive)
        : status !== undefined
        ? status === "active"
        : true;

    const coupon = new Coupon({
      code: code.toUpperCase().trim(),
      discountType,
      discountValue: Number(discountValue),
      minPurchaseAmount: minAmt,
      minOrderAmount: minAmt,
      maxDiscount: (maxDiscount !== undefined && maxDiscount !== null && maxDiscount !== "") ? Number(maxDiscount) : null,
      startDate: parseDate(startDate),
      expiryDate: parseDate(expiryDate),
      usageLimit: (usageLimit !== undefined && usageLimit !== null && usageLimit !== "") ? Number(usageLimit) : null,
      isActive: activeBool,
      status: activeBool ? "active" : "inactive",
      description: description || "",
    });

    await coupon.save();
    res.status(201).json({ success: true, data: coupon, message: "Coupon created successfully" });
  } catch (error) {
    console.error("Create coupon error:", error);
    res.status(500).json({ success: false, message: error.message || "Internal Server Error" });
  }
};

// Admin: Get all coupons
const getAllCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.json({ success: true, data: coupons });
  } catch (error) {
    console.error("Get coupons error:", error);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// Admin: Get coupon by ID
const getCouponById = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found" });
    }
    res.json({ success: true, data: coupon });
  } catch (error) {
    console.error("Get coupon by ID error:", error);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// Admin: Update Coupon
const updateCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      code,
      discountType,
      discountValue,
      minPurchaseAmount,
      minOrderAmount,
      maxDiscount,
      startDate,
      expiryDate,
      usageLimit,
      isActive,
      status,
      description,
    } = req.body;

    const coupon = await Coupon.findById(id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found" });
    }

    if (code && code.toUpperCase().trim() !== coupon.code) {
      const existing = await Coupon.findOne({ code: code.toUpperCase().trim() });
      if (existing) {
        return res.status(400).json({ success: false, message: "Coupon code already exists" });
      }
      coupon.code = code.toUpperCase().trim();
    }

    if (discountType) coupon.discountType = discountType;
    if (discountValue !== undefined) coupon.discountValue = Number(discountValue);

    const minAmt =
      minPurchaseAmount !== undefined
        ? Number(minPurchaseAmount)
        : minOrderAmount !== undefined
        ? Number(minOrderAmount)
        : undefined;

    if (minAmt !== undefined) {
      coupon.minPurchaseAmount = minAmt;
      coupon.minOrderAmount = minAmt;
    }

    if (maxDiscount !== undefined) {
      coupon.maxDiscount = (maxDiscount !== null && maxDiscount !== "") ? Number(maxDiscount) : null;
    }

    if (startDate !== undefined) {
      coupon.startDate = parseDate(startDate);
    }

    if (expiryDate !== undefined) {
      coupon.expiryDate = parseDate(expiryDate);
    }

    if (usageLimit !== undefined) {
      coupon.usageLimit = (usageLimit !== null && usageLimit !== "") ? Number(usageLimit) : null;
    }

    if (isActive !== undefined || status !== undefined) {
      const activeBool =
        isActive !== undefined ? Boolean(isActive) : status === "active";
      coupon.isActive = activeBool;
      coupon.status = activeBool ? "active" : "inactive";
    }

    if (description !== undefined) {
      coupon.description = description;
    }

    await coupon.save();
    res.json({ success: true, data: coupon, message: "Coupon updated successfully" });
  } catch (error) {
    console.error("Update coupon error:", error);
    res.status(500).json({ success: false, message: error.message || "Internal Server Error" });
  }
};

// Admin: Delete Coupon
const deleteCoupon = async (req, res) => {
  try {
    const deletedCoupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!deletedCoupon) {
      return res.status(404).json({ success: false, message: "Coupon not found" });
    }
    res.json({ success: true, message: "Coupon deleted successfully" });
  } catch (error) {
    console.error("Delete coupon error:", error);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// Frontend: Validate Coupon
const validateCoupon = async (req, res) => {
  try {
    const { code, amount } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, message: "Coupon code is required" });
    }

    const coupon = await Coupon.findOne({ code: code.toUpperCase().trim(), isActive: true });
    if (!coupon || coupon.status === "inactive") {
      return res.status(400).json({ success: false, message: "Invalid or inactive coupon code" });
    }

    // Check start date
    if (coupon.startDate && new Date() < new Date(coupon.startDate)) {
      return res.status(400).json({ success: false, message: "Coupon is not active yet" });
    }

    // Check expiry
    if (coupon.expiryDate && new Date() > new Date(coupon.expiryDate)) {
      return res.status(400).json({ success: false, message: "Coupon has expired" });
    }

    // Check usage limit
    if (coupon.usageLimit !== null && coupon.timesUsed >= coupon.usageLimit) {
      return res.status(400).json({ success: false, message: "Coupon usage limit reached" });
    }

    const subtotal = Number(amount) || 0;
    const minAmt = coupon.minPurchaseAmount || coupon.minOrderAmount || 0;
    if (minAmt > 0 && subtotal < minAmt) {
      return res.status(400).json({
        success: false,
        message: `Minimum purchase amount for this coupon is ₹${minAmt}`,
      });
    }

    let discountAmount = 0;
    if (coupon.discountType === "percentage") {
      discountAmount = (subtotal * coupon.discountValue) / 100;
      if (coupon.maxDiscount && coupon.maxDiscount > 0 && discountAmount > coupon.maxDiscount) {
        discountAmount = coupon.maxDiscount;
      }
    } else {
      discountAmount = coupon.discountValue;
    }

    if (discountAmount > subtotal) {
      discountAmount = subtotal;
    }

    res.json({
      success: true,
      data: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount: Math.round(discountAmount * 100) / 100,
      },
      message: "Coupon applied successfully!",
    });
  } catch (error) {
    console.error("Validate coupon error:", error);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// Admin: Toggle Coupon Active Status
const toggleCouponStatus = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found" });
    }
    coupon.isActive = !coupon.isActive;
    coupon.status = coupon.isActive ? "active" : "inactive";
    await coupon.save();
    res.json({ success: true, data: coupon, message: `Coupon ${coupon.isActive ? "activated" : "deactivated"} successfully` });
  } catch (error) {
    console.error("Toggle coupon status error:", error);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export default {
  createCoupon,
  getAllCoupons,
  getCouponById,
  updateCoupon,
  deleteCoupon,
  validateCoupon,
  toggleCouponStatus,
};

