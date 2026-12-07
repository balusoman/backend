import Product from "../models/product.js";
import Coupon from "../models/coupon.js";

/**
 * Server-side price calculator.
 * Recalculates ALL pricing from the database — never trusts client-sent amounts.
 *
 * @param {Array} items - Array of { productId, quantity, size? }
 * @param {string|null} couponCode - Optional coupon code
 * @param {string} paymentMethod - "UPI" | "COD" | "CARD"
 * @returns {Object} { validatedItems, subtotal, tax, shipping, codFee, discount, couponCode, totalAmount }
 */
export async function calculateOrderPrice(items, couponCode, paymentMethod) {
  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new Error("Order must contain at least one item.");
  }

  // 1. Fetch all products from DB in one query
  const productIds = items.map((item) => item.productId);
  const products = await Product.find({ _id: { $in: productIds } });

  const productMap = new Map();
  for (const p of products) {
    productMap.set(p._id.toString(), p);
  }

  // 2. Validate each item and build validated items array
  const validatedItems = [];
  let subtotal = 0;
  let totalDeliveryPrice = 0;

  for (const item of items) {
    const product = productMap.get(item.productId?.toString());

    if (!product) {
      throw new Error(`Product not found: ${item.productId}`);
    }

    if (product.status === "inactive" || product.status === "draft") {
      throw new Error(`Product "${product.productName}" is not available.`);
    }

    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));

    if (quantity > product.stockQty) {
      throw new Error(
        `Insufficient stock for "${product.productName}". Available: ${product.stockQty}, Requested: ${quantity}`
      );
    }

    // Use discountPrice if available, otherwise regular price
    const unitPrice = product.discountPrice > 0 ? product.discountPrice : product.price;

    validatedItems.push({
      productId: product._id,
      name: product.productName,
      price: unitPrice,
      quantity,
      model: product.sku || "",
      image: product.mainImage || "",
      size: item.size || "",
    });

    subtotal += unitPrice * quantity;
    totalDeliveryPrice += (product.deliveryPrice || 0);
  }

  // 3. Calculate discount from coupon (server-side validation)
  let discount = 0;
  let validatedCouponCode = null;

  if (couponCode && couponCode.trim()) {
    const coupon = await Coupon.findOne({
      code: couponCode.toUpperCase().trim(),
      isActive: true,
    });

    if (coupon && coupon.status !== "inactive") {
      const now = new Date();
      const isStarted = !coupon.startDate || now >= new Date(coupon.startDate);
      const isNotExpired = !coupon.expiryDate || now <= new Date(coupon.expiryDate);
      const hasUsagesLeft =
        coupon.usageLimit === null || coupon.timesUsed < coupon.usageLimit;
      const meetsMinAmount =
        subtotal >= (coupon.minPurchaseAmount || coupon.minOrderAmount || 0);

      if (isStarted && isNotExpired && hasUsagesLeft && meetsMinAmount) {
        if (coupon.discountType === "percentage") {
          discount = (subtotal * coupon.discountValue) / 100;
          if (coupon.maxDiscount && coupon.maxDiscount > 0 && discount > coupon.maxDiscount) {
            discount = coupon.maxDiscount;
          }
        } else {
          discount = coupon.discountValue;
        }

        if (discount > subtotal) {
          discount = subtotal;
        }

        discount = Math.round(discount * 100) / 100;
        validatedCouponCode = coupon.code;
      }
      // If coupon is invalid/expired, we silently ignore it (don't block the order)
    }
  }

  // 4. Calculate tax: 5% on (subtotal - discount)
  const tax = Math.round((subtotal - discount) * 0.05 * 100) / 100;

  // 5. Calculate shipping: free above ₹1999, otherwise use product delivery prices
  const shipping = subtotal > 1999 ? 0 : totalDeliveryPrice;

  // 6. COD fee: ₹14 if payment method is COD
  const codFee = paymentMethod === "COD" ? 14 : 0;

  // 7. Total
  const totalAmount =
    Math.round((subtotal - discount + tax + shipping + codFee) * 100) / 100;

  return {
    validatedItems,
    subtotal,
    tax,
    shipping,
    codFee,
    discount,
    couponCode: validatedCouponCode,
    totalAmount,
  };
}
