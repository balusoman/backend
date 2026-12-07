import mongoose from "mongoose";

const articleSchema = new mongoose.Schema(
  {
    articleTitle: { type: String, required: true, minlength: 3 },
    slug: { type: String, unique: true, required: true },

    sku: { type: String, required: true },
    status: { type: String, required: true, default: "active" },

    author: { type: String, required: true },
    designation: { type: String, required: true },

    sortOrder: { type: Number, default: null },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    categoryName: { type: String, required: true },

    shortDescription: { type: String, required: true },
    longDescription: { type: String, required: true },

    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    metaKeywords: { type: String, default: "" },

    mainImage: { type: String, required: true },
    mainImagePublicId: { type: String, required: true }, // Store the public_id for future deletion
  },
  { timestamps: true },
);

const Article = mongoose.model("Article", articleSchema);

export default Article;
