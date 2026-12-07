import mongoose from "mongoose";

const subCategorySchema = new mongoose.Schema(
  {
    subCategoryName: { type: String, required: true, minlength: 3 },
    slug: { type: String, unique: true, required: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    image: { type: String, default: null }, // file path
    imagePublicId: { type: String, default: null }, // S3 public ID
  },
  { timestamps: true },
);

const SubCategory = mongoose.model("SubCategory", subCategorySchema);

export default SubCategory;
