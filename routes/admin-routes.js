import express from "express";

import verifyToken from "../middleware/verify-token.js";
import extractFile from "../middleware/file.js";
import upload from "../middleware/upload.js";

import categoryControllers from "../controllers/category-controllers.js";
import productControllers from "../controllers/product-controllers.js";
import subCategoryControllers from "../controllers/sub-category-controllers.js";
import orderControllers from "../controllers/order-controllers.js";
import articleControllers from "../controllers/article-controllers.js";
import reviewControllers from "../controllers/review-controllers.js";
import couponControllers from "../controllers/coupon-controllers.js";

const router = express.Router();

/**
 * Multer upload configuration
 */
const uploadFields = upload.fields([
  { name: "mainImage", maxCount: 1 },
  { name: "secondary1", maxCount: 1 },
  { name: "secondary2", maxCount: 1 },
  { name: "sizeChartImage", maxCount: 1 },
  { name: "videos", maxCount: 10 },
]);

/**
 * Category routes
 */
router.post(
  "/add-category",
  verifyToken,
  (req, res, next) => {
    req.uploadFolder = "categories";
    next();
  },
  extractFile,
  categoryControllers.createCategory,
);

router.get("/get-categories", verifyToken, categoryControllers.getCategories);

router.get("/category", verifyToken, categoryControllers.getAllCategories);

router.get("/category/:id", verifyToken, categoryControllers.getCategoryById);

router.put(
  "/category/:id",
  verifyToken,
  (req, res, next) => {
    req.uploadFolder = "categories";
    next();
  },
  extractFile,
  categoryControllers.updateCategory,
);

router.delete("/category/:id", verifyToken, categoryControllers.deleteCategory);

/**
 * Sub-category routes
 */
router.post(
  "/sub-categories",
  verifyToken,
  (req, res, next) => {
    req.uploadFolder = "sub-categories";
    next();
  },
  extractFile,
  subCategoryControllers.createSubCategory,
);

router.get(
  "/sub-categories",
  verifyToken,
  subCategoryControllers.getSubCategories,
);

router.get(
  "/sub-category/:id",
  verifyToken,
  subCategoryControllers.getSubCategoryById,
);

router.put(
  "/sub-category/:id",
  verifyToken,
  (req, res, next) => {
    req.uploadFolder = "sub-categories";
    next();
  },
  extractFile,
  subCategoryControllers.updateSubCategory,
);

router.delete(
  "/sub-category/:id",
  verifyToken,
  subCategoryControllers.deleteSubCategory,
);

router.get(
  "/sub-categories-by-category/:categoryId",
  verifyToken,
  subCategoryControllers.getSubCategoriesByCategory,
);

/**
 * Product routes
 */
router.post(
  "/add-product",
  verifyToken,
  uploadFields,
  productControllers.createProduct,
);

router.get("/get-products", verifyToken, productControllers.getProducts);

router.get(
  "/product/:productId",
  verifyToken,
  productControllers.getProductById,
);

router.put(
  "/product/:id",
  verifyToken,
  uploadFields,
  productControllers.updateProduct,
);

router.delete("/product/:id", verifyToken, productControllers.deleteProduct);

/**
 * Orders
 */
router.get("/orders", verifyToken, orderControllers.getAllOrders);

router.get("/returned-orders", verifyToken, orderControllers.getReturnedOrders);

router.delete("/order/:id", verifyToken, orderControllers.deleteOrder);

router.patch(
  "/orders/:orderId/tracking",
  verifyToken,
  orderControllers.updateTrackingInfo,
);

router.patch(
  "/orders/:orderId/return",
  verifyToken,
  orderControllers.returnOrder,
);

/**
 * Trending products
 */
router.post(
  "/trending-products",
  verifyToken,
  productControllers.addTrendingProducts,
);

router.get(
  "/trending-products",
  verifyToken,
  productControllers.getTrendingProducts,
);

router.patch(
  "/trending-products/:productId",
  verifyToken,
  productControllers.removeFromTrendingProducts,
);

/**
 * Best-selling products
 */
router.post(
  "/best-selling-products",
  verifyToken,
  productControllers.addBestsellingProducts,
);

router.get(
  "/best-selling-products",
  verifyToken,
  productControllers.getBestsellingProducts,
);

router.patch(
  "/best-selling-products/:productId",
  verifyToken,
  productControllers.removeFromBestsellingProducts,
);

/**
 * Articles
 */
router.post(
  "/add-article",
  verifyToken,
  uploadFields,
  articleControllers.createArticle,
);

router.put(
  "/article/:id",
  verifyToken,
  uploadFields,
  articleControllers.updateArticle,
);

router.delete("/article/:id", verifyToken, articleControllers.deleteArticle);

router.get("/articles", verifyToken, articleControllers.getArticles);

router.get(
  "/article/:articleId",
  verifyToken,
  articleControllers.getArticleById,
);

/**
 * Reviews
 */
router.get("/reviews", verifyToken, reviewControllers.getAllReviews);

router.put("/review/:id", verifyToken, reviewControllers.updateReviewStatus);

router.delete("/review/:id", verifyToken, reviewControllers.deleteReview);

/**
 * Coupons
 */
router.post("/coupons", verifyToken, couponControllers.createCoupon);
router.get("/coupons", verifyToken, couponControllers.getAllCoupons);
router.get("/coupon/:id", verifyToken, couponControllers.getCouponById);
router.put("/coupon/:id", verifyToken, couponControllers.updateCoupon);
router.delete("/coupon/:id", verifyToken, couponControllers.deleteCoupon);
router.patch("/coupon/:id/toggle", verifyToken, couponControllers.toggleCouponStatus);

/**
 * External image uploads
 */
router.post(
  "/articles/upload-external-images",
  verifyToken,
  articleControllers.uploadExternalImages,
);

router.post(
  "/products/upload-external-images",
  verifyToken,
  productControllers.uploadExternalImages,
);

export default router;
