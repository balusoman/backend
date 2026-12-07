import SubCategory from "../models/sub-category.js";
import deleteFromCloudinary from "../utils/delete-from-cloudinary.js";

const createSubCategory = async (req, res) => {
  try {
    const subCategoryData = {
      subCategoryName: req.body.subCategoryName,
      slug: req.body.slug,
      status: req.body.status,
      categoryId: req.body.categoryId,

      // ✅ S3 public URL
      image: req.file ? req.file.path : null,
      imagePublicId: req.file ? req.file.filename : null, // Store the S3 object key for deletion
    };

    const subCategory = new SubCategory(subCategoryData);
    await subCategory.save();

    res.status(201).json({
      success: true,
      message: "Sub-category added successfully",
      subCategoryitem: subCategory,
    });
  } catch (err) {
    console.error("Create sub-category error:", err);
    res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};

const getSubCategories = async (req, res) => {
  try {
    const subCategories = await SubCategory.find().populate(
      "categoryId",
      "categoryName",
    );
    res.status(200).json({ success: true, data: subCategories });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const deleteSubCategory = async (req, res) => {
  try {
    const id = req.params.id;

    console.log("Deleting SubCategory ID:", id);

    // 1. Fetch subcategory
    const subCat = await SubCategory.findById(id);

    if (!subCat) {
      return res.status(404).json({
        success: false,
        message: "SubCategory not found",
      });
    }

    // 2. Delete image from S3 (best-effort)
    if (subCat.image) {
      try {
        await deleteFromCloudinary(subCat.imagePublicId);
      } catch (err) {
        console.error(
          "Failed to delete sub-category image from S3:",
          err.message,
        );
      }
    }

    // 3. Delete DB document
    await SubCategory.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: "SubCategory deleted successfully",
    });
  } catch (err) {
    console.error("Delete sub-category error:", err);
    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

const getSubCategoryById = async (req, res) => {
  try {
    const id = req.params.id;
    const subCategory = await SubCategory.findById(id);
    if (!subCategory) {
      return res
        .status(404)
        .json({ success: false, message: "SubCategory not found" });
    }
    res.status(200).json({ success: true, data: subCategory });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const updateSubCategory = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Fetch existing subCategory
    const subCategory = await SubCategory.findById(id);
    if (!subCategory) {
      return res.status(404).json({
        success: false,
        message: "SubCategory not found",
      });
    }

    // 2. Prepare update payload
    const updatedData = {
      subCategoryName: req.body.subCategoryName,
      slug: req.body.slug,
      status: req.body.status,
      categoryId: req.body.categoryId,
    };

    // 3. Handle image update (S3-safe)
    if (req.file) {
      // Delete old image from S3 (best-effort)
      if (subCategory.image) {
        try {
          await deleteFromCloudinary(subCategory.imagePublicId);
        } catch (err) {
          console.error(
            "Failed to delete old subCategory image from S3:",
            err.message,
          );
        }
      }

      // Store new S3 image URL
      updatedData.image = req.file.path;
    }

    // 4. Update subCategory
    const updatedSubCategory = await SubCategory.findByIdAndUpdate(
      id,
      updatedData,
      { new: true },
    );

    res.status(200).json({
      success: true,
      message: "SubCategory updated successfully",
      data: updatedSubCategory,
    });
  } catch (err) {
    console.error("Update SubCategory Error:", err);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

const getSubCategoriesByCategory = async (req, res) => {
  try {
    const categoryId = req.params.categoryId;
    const subCategories = await SubCategory.find({ categoryId: categoryId });
    res.status(200).json({ success: true, data: subCategories });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};
const getSubCategoryBySlug = async (req, res) => {
  try {
    const subCategorySlug = req.params.subCategorySlug;
    const subCategory = await SubCategory.findOne({ slug: subCategorySlug });
    if (!subCategory) {
      return res
        .status(404)
        .json({ success: false, message: "SubCategory not found" });
    }
    res.status(200).json({ success: true, data: subCategory });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

export default {
  createSubCategory,
  getSubCategories,
  deleteSubCategory,
  getSubCategoryBySlug,
  getSubCategoryById,
  updateSubCategory,
  getSubCategoriesByCategory,
};
