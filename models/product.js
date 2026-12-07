import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema({
  productName: String,
  slug: String,
  sku: String,
  brand: String,
  status: String,
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category" },
  categoryName: String,
  subcategory: { type: mongoose.Schema.Types.ObjectId, ref: "subcategories" },
  subCategoryName: String,
  sortOrder: Number,
  price: Number,
  discountPrice: Number,
  stockQty: Number,
  tax: Number,
  shortDescription: String,
  longDescription: String,
  purpose: String,
  material: String,
  careInstructions: String,
  shipping_returns: String,
  isTrending: { type: Boolean, default: false },
  isBestseller: { type: Boolean, default: false },
  selectedProducts: [
    {
      _id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
      },
      name: { type: String },
      image: { type: String },
      model: { type: String },
    },
  ],
  metaTitle: String,
  metaDescription: String,
  metaKeywords: String,

  mainImage: String,
  mainImagePublicId: String,
  secondary1: String,
  secondary1PublicId: String,
  secondary2: String,
  secondary2PublicId: String,
  videos: [
    {
      url: String,
      publicId: String,
      description: String,
    },
  ],
  deliveryPrice: { type: Number, default: 0 },
  hasSizeChart: { type: Boolean, default: false },
  sizeChartImage: String,
  sizeChartImagePublicId: String,
  averageRating: {
    type: Number,
    default: 0,
  },

  reviewCount: {
    type: Number,
    default: 0,
  },

  createdAt: { type: Date, default: Date.now },
});

const Product = mongoose.model("Product", ProductSchema);

export default Product;
