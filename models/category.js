import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    categoryName: { type: String, required: true, minlength: 3 },
    slug: { type: String, unique: true, required: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    sortOrder: { type: Number, default: null },
    description: { type: String, default: "" },
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    metaKeywords: { type: String, default: "" },
    image: { type: String, default: null }, // file path
    imagePublicId: { type: String, default: null }, // public ID for Cloudinary
  },
  { timestamps: true },
);

const Category = mongoose.model("Category", categorySchema);

export default Category;
