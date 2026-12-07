import express from "express";

import categoryControllers from "../controllers/category-controllers.js";
import productControllers from "../controllers/product-controllers.js";
import subCategoryControllers from "../controllers/sub-category-controllers.js";
import paymentControllers from "../controllers/payment-controllers.js";
import orderControllers from "../controllers/order-controllers.js";
import reviewControllers from "../controllers/review-controllers.js";
import articleControllers from "../controllers/article-controllers.js";
import couponControllers from "../controllers/coupon-controllers.js";

const router = express.Router();

/**
 * Category & Product routes
 */
router.get("/categories", categoryControllers.getCategoriesAndSubCategories);
router.get("/products", productControllers.getAllProducts);

router.get("/categories/:categoryName", categoryControllers.getCategoryByName);
router.get(
  "/categories/slug/:categorySlug",
  categoryControllers.getCategoryBySlug
);

router.get("/product/slug/:productSlug", productControllers.getProductBySlug);

router.get("/products/:categoryId", productControllers.getProductsByCategoryId);

/**
 * Subcategory routes
 */
router.get(
  "/subcategories/:categoryId",
  subCategoryControllers.getSubCategoriesByCategory
);
router.get("/subcategory/:id", subCategoryControllers.getSubCategoryById);

router.get(
  "/subcategory/slug/:subCategorySlug",
  subCategoryControllers.getSubCategoryBySlug
);

/**
 * Product detail & listing
 */
router.get("/product/:productId", productControllers.getProductById);
router.get(
  "/products/sub/:subCategoryId",
  productControllers.getProductsBySubCategoryId
);

/**
 * Orders & payments
 */
router.get("/order/:orderId", paymentControllers.getOrder);
router.post("/return-order/:orderId", orderControllers.returnOrder);

/**
 * Reviews
 */
router.post("/review", reviewControllers.addReview);
router.get(
  "/reviews/product/:productId",
  reviewControllers.getReviewsByProductId
);
router.get(
  "/reviews/order/:orderId",
  reviewControllers.getReviewsByOrderId
);

/**
 * Coupons
 */
router.post("/validate-coupon", couponControllers.validateCoupon);

/**
 * Articles
 */
router.get("/articles", articleControllers.getArticles);
router.get("/article/:articleId", articleControllers.getArticleById);
router.get("/article/slug/:articleSlug", articleControllers.getArticleBySlug);

/**
 * Product insights
 */
router.get("/bestsellers", productControllers.getBestsellingProducts);
router.get("/trending", productControllers.getTrendingProducts);
router.get("/searchProducts", productControllers.searchProducts);

export default router;
