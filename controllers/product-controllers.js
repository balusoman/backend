import Product from "../models/product.js";
import axios from "axios";
import path from "path";
import cloudinary from "../utils/cloudinary.js";
import deleteFromCloudinary from "../utils/delete-from-cloudinary.js";

const createProduct = async (req, res) => {
  try {
    const body = req.body;
    const files = req.files;
    console.log("files", files);
    const selectedProducts = body.selectedProducts
      ? JSON.parse(body.selectedProducts)
      : [];

    const product = new Product({
      ...body,
      selectedProducts,

      // Single image (if any)
      image: req.file ? req.file.location : null,

      // Multiple named images
      mainImage: files?.mainImage?.[0]?.path || "",
      mainImagePublicId: files?.mainImage?.[0]?.filename || "",

      secondary1: files?.secondary1?.[0]?.path || "",
      secondary1PublicId: files?.secondary1?.[0]?.filename || "",

      secondary2: files?.secondary2?.[0]?.path || "",
      secondary2PublicId: files?.secondary2?.[0]?.filename || "",

      // Multiple videos
      videos: (() => {
        const videoFiles = files?.videos || [];
        const videoDescriptions = body.videoDescriptions
          ? (typeof body.videoDescriptions === "string"
              ? JSON.parse(body.videoDescriptions)
              : body.videoDescriptions)
          : [];
        return videoFiles.map((file, index) => ({
          url: file.path || "",
          publicId: file.filename || "",
          description: videoDescriptions[index] || "",
        }));
      })(),
      deliveryPrice: body.deliveryPrice || 0,
      hasSizeChart: body.hasSizeChart === "true" || body.hasSizeChart === true,
      sizeChartImage: files?.sizeChartImage?.[0]?.path || "",
      sizeChartImagePublicId: files?.sizeChartImage?.[0]?.filename || "",
    });

    await product.save();

    res.status(201).json({
      message: "Product created successfully",
      product,
    });
  } catch (err) {
    console.error("Product create error:", err);
    res.status(500).json({
      error: "Internal Server Error",
    });
  }
};

const getProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json({ success: true, data: products });
  } catch (err) {
    console.error("Get products error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const productId = req.params.id;

    // Remove product references from selectedProducts
    await Product.updateMany(
      { "selectedProducts._id": productId },
      { $pull: { selectedProducts: { _id: productId } } },
    );

    // Delete the product
    const deletedProduct = await Product.findByIdAndDelete(productId);

    if (!deletedProduct) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Delete images and videos from Cloudinary
    const publicIds = [
      deletedProduct.mainImagePublicId,
      deletedProduct.secondary1PublicId,
      deletedProduct.secondary2PublicId,
      deletedProduct.sizeChartImagePublicId,
    ];

    // Add all video publicIds
    if (deletedProduct.videos && deletedProduct.videos.length > 0) {
      deletedProduct.videos.forEach((v) => {
        if (v.publicId) publicIds.push(v.publicId);
      });
    }

    for (const publicId of publicIds) {
      if (publicId) {
        try {
          await deleteFromCloudinary(publicId);
        } catch (err) {
          console.error(
            `Failed to delete Cloudinary asset (${publicId}):`,
            err.message,
          );
        }
      }
    }

    res.json({
      message:
        "Product deleted and removed from selected products successfully",
    });
  } catch (err) {
    console.error("Delete product error:", err);
    res.status(500).json({
      error: "Internal Server Error",
    });
  }
};

const getProductById = async (req, res) => {
  try {
    const productId = req.params.productId;
    console.log("Fetching product with ID:", productId);
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json({ success: true, data: product });
  } catch (err) {
    console.error("Get product by ID error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const updateProduct = async (req, res) => {
  try {
    console.log("Update product request body:", req.body);
    const productId = req.params.id;
    const body = req.body;
    const files = req.files;

    // Fetch existing product
    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        error: "Product not found",
      });
    }

    // Parse selected products
    const selectedProducts = body.selectedProducts
      ? JSON.parse(body.selectedProducts)
      : product.selectedProducts;

    const updatedData = {
      ...body,
      selectedProducts,
    };

    // Main Image
    if (files?.mainImage?.[0]) {
      if (product.mainImagePublicId) {
        try {
          await deleteFromCloudinary(product.mainImagePublicId);
        } catch (err) {
          console.error("Failed to delete old main image:", err.message);
        }
      }

      updatedData.mainImage = files.mainImage[0].path;
      updatedData.mainImagePublicId = files.mainImage[0].filename;
    }

    // Secondary 1
    if (files?.secondary1?.[0]) {
      if (product.secondary1PublicId) {
        try {
          await deleteFromCloudinary(product.secondary1PublicId);
        } catch (err) {
          console.error("Failed to delete old secondary1:", err.message);
        }
      }

      updatedData.secondary1 = files.secondary1[0].path;
      updatedData.secondary1PublicId = files.secondary1[0].filename;
    }

    // Secondary 2
    if (files?.secondary2?.[0]) {
      if (product.secondary2PublicId) {
        try {
          await deleteFromCloudinary(product.secondary2PublicId);
        } catch (err) {
          console.error("Failed to delete old secondary2:", err.message);
        }
      }

      updatedData.secondary2 = files.secondary2[0].path;
      updatedData.secondary2PublicId = files.secondary2[0].filename;
    }

    // Multiple Videos
    let existingVideos = product.videos || [];

    // Remove videos if requested
    if (body.removedVideos) {
      const removedPublicIds = typeof body.removedVideos === "string"
        ? JSON.parse(body.removedVideos)
        : body.removedVideos;
      for (const publicId of removedPublicIds) {
        if (publicId) {
          try {
            await deleteFromCloudinary(publicId);
          } catch (err) {
            console.error("Failed to delete video:", err.message);
          }
        }
      }
      existingVideos = existingVideos.filter(
        (v) => !removedPublicIds.includes(v.publicId),
      );
    }

    // Add newly uploaded videos
    const newVideoFiles = files?.videos || [];
    const videoDescriptions = body.videoDescriptions
      ? (typeof body.videoDescriptions === "string"
          ? JSON.parse(body.videoDescriptions)
          : body.videoDescriptions)
      : [];
    const newVideos = newVideoFiles.map((file, index) => ({
      url: file.path || "",
      publicId: file.filename || "",
      description: videoDescriptions[index] || "",
    }));

    updatedData.videos = [...existingVideos, ...newVideos];

    // Delivery Price
    if (body.deliveryPrice !== undefined) {
      updatedData.deliveryPrice = body.deliveryPrice;
    }

    // Size Chart Image
    if (files?.sizeChartImage?.[0]) {
      if (product.sizeChartImagePublicId) {
        try {
          await deleteFromCloudinary(product.sizeChartImagePublicId);
        } catch (err) {
          console.error("Failed to delete old size chart image:", err.message);
        }
      }
      updatedData.sizeChartImage = files.sizeChartImage[0].path;
      updatedData.sizeChartImagePublicId = files.sizeChartImage[0].filename;
    }

    // Size Chart Toggle
    if (body.hasSizeChart !== undefined) {
      updatedData.hasSizeChart = body.hasSizeChart === "true" || body.hasSizeChart === true;
    }

    // Update product
    const updatedProduct = await Product.findByIdAndUpdate(
      productId,
      updatedData,
      { new: true },
    );

    res.json({
      message: "Product updated successfully",
      data: updatedProduct,
    });
  } catch (err) {
    console.error("Update product error:", err);

    res.status(500).json({
      error: "Internal Server Error",
    });
  }
};

const getProductsByCategoryId = async (req, res) => {
  try {
    const categoryId = req.params.categoryId;

    // Assuming you have a Product model and products have a categoryId field
    // const products = await Product.find({ category: categoryId });
    const products = await Product.find({
      category: categoryId,
      status: "active",
    });

    res.json({ success: true, data: products });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const getProductsBySubCategoryId = async (req, res) => {
  try {
    const subCategoryId = req.params.subCategoryId;
    const products = await Product.find({ subcategory: subCategoryId });
    res.json({ success: true, data: products });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const addTrendingProducts = async (req, res) => {
  try {
    const { productId } = req.body; // expecting a single product ID

    if (!productId) {
      return res
        .status(400)
        .json({ success: false, message: "productId is required" });
    }

    const updated = await Product.findByIdAndUpdate(
      productId,
      { $set: { isTrending: true } },
      { new: true },
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }

    res.json({
      success: true,
      message: "Trending product updated successfully",
      data: updated,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const getTrendingProducts = async (req, res) => {
  try {
    const trendingProducts = await Product.find({ isTrending: true });
    res.json({ success: true, data: trendingProducts });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const removeFromTrendingProducts = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!productId) {
      return res
        .status(400)
        .json({ success: false, message: "productId is required" });
    }
    const updated = await Product.findByIdAndUpdate(
      productId,
      { $set: { isTrending: false } },
      { new: true },
    );
    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }
    res.json({
      success: true,
      message: "Product removed from trending successfully",
      data: updated,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const addBestsellingProducts = async (req, res) => {
  try {
    const { productId } = req.body; // expecting a single product ID
    if (!productId) {
      return res
        .status(400)
        .json({ success: false, message: "productId is required" });
    }
    const updated = await Product.findByIdAndUpdate(
      productId,
      { $set: { isBestseller: true } },
      { new: true },
    );
    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }
    res.json({
      success: true,
      message: "Bestselling product updated successfully",
      data: updated,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
const getBestsellingProducts = async (req, res) => {
  try {
    const bestsellingProducts = await Product.find({ isBestseller: true });
    res.json({ success: true, data: bestsellingProducts });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const removeFromBestsellingProducts = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!productId) {
      return res
        .status(400)
        .json({ success: false, message: "productId is required" });
    }
    const updated = await Product.findByIdAndUpdate(
      productId,
      { $set: { isBestseller: false } },
      { new: true },
    );
    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }
    res.json({
      success: true,
      message: "Product removed from bestselling successfully",
      data: updated,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
const searchProducts = async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res
        .status(400)
        .json({ success: false, message: "Search query is required" });
    }
    const safeQuery = typeof query === "string" ? query : "";
    const products = await Product.find({
      $and: [
        { status: "active" },
        {
          $or: [{ productName: { $regex: safeQuery, $options: "i" } }],
        },
      ],
    });
    res.json({ success: true, data: products });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const uploadExternalImages = async (req, res) => {
  const { imageUrls } = req.body;

  const replacements = [];

  for (const imageUrl of imageUrls) {
    try {
      const result = await cloudinary.uploader.upload(imageUrl, {
        folder: "product banners",
        public_id: `product_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2)}`,
      });

      replacements.push({
        oldUrl: imageUrl,
        newUrl: result.secure_url,
        publicId: result.public_id,
      });
    } catch (err) {
      console.error("Cloudinary upload failed:", imageUrl, err.message);
    }
  }

  res.json({ replacements });
};

const getAllProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json({ success: true, data: products });
  } catch (err) {
    console.error("Get products error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const getProductBySlug = async (req, res) => {
  try {
    const productSlug = req.params.productSlug;
    console.log("Fetching product with slug:", productSlug);
    const product = await Product.findOne({ slug: productSlug });
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json({ success: true, data: product });
  } catch (err) {
    console.error("Get product by slug error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export default {
  createProduct,
  getProducts,
  deleteProduct,
  getProductById,
  getProductBySlug,
  updateProduct,
  getProductsByCategoryId,
  getProductsBySubCategoryId,
  addTrendingProducts,
  getTrendingProducts,
  removeFromTrendingProducts,
  addBestsellingProducts,
  getBestsellingProducts,
  removeFromBestsellingProducts,
  searchProducts,
  uploadExternalImages,
  getAllProducts,
};
