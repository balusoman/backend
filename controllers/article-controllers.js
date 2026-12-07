import Article from "../models/article.js";
import axios from "axios";
import path from "path";
import cloudinary from "../utils/cloudinary.js";

import deleteFromCloudinary from "../utils/delete-from-cloudinary.js";

const createArticle = async (req, res) => {
  try {
    const articleData = req.body;

    if (req.files?.mainImage?.[0]) {
      articleData.mainImage = req.files.mainImage[0].path;
      articleData.mainImagePublicId = req.files.mainImage[0].filename; // Store the public_id for future deletion
    }

    const article = new Article(articleData);
    await article.save();

    res.status(201).json({
      success: true,
      message: "Article added successfully",
      articleItem: article,
    });
  } catch (err) {
    console.error("Create article error:", err);
    res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};

const getArticles = async (req, res) => {
  try {
    const articles = await Article.find().sort({ createdAt: -1 });
    res.json({ success: true, data: articles });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
const getArticleById = async (req, res) => {
  try {
    const article = await Article.findById(req.params.articleId);
    if (!article) {
      return res
        .status(404)
        .json({ success: false, message: "Article not found" });
    }
    res.json({ success: true, data: article });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const updateArticle = async (req, res) => {
  try {
    const articleId = req.params.id;
    const body = req.body;

    // 1. Fetch existing article
    const existingArticle = await Article.findById(articleId);
    console.log("Existing Article:", existingArticle);
    if (!existingArticle) {
      return res.status(404).json({
        success: false,
        message: "Article not found",
      });
    }

    const updatedData = { ...body };

    // 2. If new image uploaded → delete old image from S3
    if (req.files?.mainImage?.[0]) {
      if (existingArticle.mainImagePublicId) {
        try {
          await deleteFromCloudinary(existingArticle.mainImagePublicId);
        } catch (err) {
          console.error("Failed to delete old article image:", err.message);
        }
      }

      // 3. Store new S3 image URL
      updatedData.mainImage = req.files.mainImage[0].path;
      updatedData.mainImagePublicId = req.files.mainImage[0].filename; // Store the public_id for future deletion
    }

    // 4. Update article
    const updatedArticle = await Article.findByIdAndUpdate(
      articleId,
      updatedData,
      { new: true },
    );

    res.json({
      success: true,
      message: "Article updated successfully",
      articleItem: updatedArticle,
    });
  } catch (err) {
    console.error("Update article error:", err);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

const deleteArticle = async (req, res) => {
  try {
    const articleId = req.params.id;

    // 1. Fetch article first
    const article = await Article.findById(articleId);
    if (!article) {
      return res.status(404).json({
        success: false,
        message: "Article not found",
      });
    }

    // 2. Delete image from S3 (non-blocking)
    if (article.mainImage) {
      try {
        await deleteFromCloudinary(article.mainImagePublicId);
      } catch (err) {
        console.error("Failed to delete article image from S3:", err.message);
      }
    }

    // 3. Delete article from database
    await Article.findByIdAndDelete(articleId);

    res.json({
      success: true,
      message: "Article and image deleted successfully",
    });
  } catch (err) {
    console.error("Delete article error:", err);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

const uploadExternalImages = async (req, res) => {
  const { imageUrls, type = "article banners" } = req.body;

  const replacements = [];

  for (const imageUrl of imageUrls) {
    try {
      const result = await cloudinary.uploader.upload(imageUrl, {
        folder: type, // "articles" or "products"
        public_id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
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

const getArticleBySlug = async (req, res) => {
  try {
    const articleSlug = req.params.articleSlug;
    const article = await Article.findOne({ slug: articleSlug });
    if (!article) {
      return res
        .status(404)
        .json({ success: false, message: "Article not found" });
    }
    res.json({ success: true, data: article });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

export default {
  createArticle,
  getArticles,
  getArticleBySlug,
  getArticleById,
  updateArticle,
  deleteArticle,
  uploadExternalImages,
};
