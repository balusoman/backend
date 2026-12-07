import Category from "../models/category.js";
import SubCategory from "../models/sub-category.js";
import deleteFromCloudinary from "../utils/delete-from-cloudinary.js";

const createCategory = async (req, res) => {
  try {
    console.log("Request Body:", req.body);
    console.log("Uploaded File:", req.file);

    const categoryData = {
      categoryName: req.body.categoryName,
      slug: req.body.slug,
      status: req.body.status,
      sortOrder: req.body.sortOrder,
      description: req.body.description,
      metaTitle: req.body.metaTitle,
      metaDescription: req.body.metaDescription,
      metaKeywords: req.body.metaKeywords,

      // ✅ S3 image URL
      image: req.file ? req.file.path : null,
      imagePublicId: req.file.filename,
    };

    const category = new Category(categoryData);
    await category.save();

    res.status(201).json({
      success: true,
      message: "Category added successfully",
      categoryitem: category,
    });
  } catch (err) {
    console.error("Create category error:", err);
    res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};

const getCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ createdAt: -1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    // Delete image from S3 (best-effort)
    if (category.image) {
      try {
        await deleteFromCloudinary(category.imagePublicId);
      } catch (err) {
        console.error("Failed to delete category image from S3:", err.message);
      }
    }

    // Delete category from DB
    await Category.findByIdAndDelete(req.params.id);

    return res.json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (err) {
    console.error("Delete category error:", err);
    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

const updateCategory = async (req, res) => {
  try {
    const id = req.params.id;

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    // Prepare updated data
    const updatedData = {
      categoryName: req.body.categoryName,
      slug: req.body.slug,
      status: req.body.status,
      sortOrder: req.body.sortOrder,
      description: req.body.description,
      metaTitle: req.body.metaTitle,
      metaDescription: req.body.metaDescription,
      metaKeywords: req.body.metaKeywords,
    };

    // If new image uploaded → delete old image from S3
    if (req.file) {
      console.log("New image uploaded:", category.imagePublicId);
      if (category.imagePublicId) {
        try {
          await deleteFromCloudinary(category.imagePublicId);
        } catch (err) {
          console.error(err);
        }
      }

      updatedData.image = req.file.path;
      updatedData.imagePublicId = req.file.filename;
    }

    await Category.findByIdAndUpdate(id, updatedData, { new: true });

    res.json({
      success: true,
      message: "Category updated successfully",
    });
  } catch (error) {
    console.error("Update category error:", error);
    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

const getCategoryById = async (req, res) => {
  try {
    const categoryId = req.params.id;

    const category = await Category.findById(categoryId);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    res.json({
      success: true,
      data: category,
    });
  } catch (error) {
    console.error("Error fetching category:", error);
    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

const getCategoriesAndSubCategories = async (req, res) => {
  try {
    const categories = await Category.find({ status: "active" });

    const subCategories = await SubCategory.find({ status: "active" });

    const merged = categories.map((cat) => ({
      ...cat.toObject(),
      subCategories: subCategories.filter((sc) =>
        sc.categoryId.equals(cat._id),
      ),
    }));

    res.json({ success: true, data: merged });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

const getCategoryByName = async (req, res) => {
  try {
    const categoryName = req.params.categoryName;
    const category = await Category.findOne({ categoryName: categoryName });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const subCategories = await SubCategory.find({ categoryId: category._id });

    res.json({
      success: true,
      data: {
        ...category.toObject(),
        subCategories,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ categoryName: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
const getCategoryBySlug = async (req, res) => {
  try {
    const categorySlug = req.params.categorySlug;
    const category = await Category.findOne({ slug: categorySlug });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }
    const subCategories = await SubCategory.find({ categoryId: category._id });

    res.json({
      success: true,
      data: {
        ...category.toObject(),
        subCategories,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

export default {
  createCategory,
  getCategories,
  getCategoryBySlug,
  deleteCategory,
  updateCategory,
  getCategoryById,
  getCategoriesAndSubCategories,
  getCategoryByName,
  getAllCategories,
};
