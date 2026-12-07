import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary from "../utils/cloudinary.js";

const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    let folder = "uploads";

    if (req.originalUrl.includes("category")) {
      folder = "categories";
    } else if (req.originalUrl.includes("product")) {
      folder = "products";
    } else if (req.originalUrl.includes("article")) {
      folder = "articles";
    }

    if (file.fieldname === "videos") {
      return {
        folder,
        resource_type: "video",
        public_id: `${Date.now()}_${file.originalname.split(".")[0]}`,
        allowed_formats: ["mp4", "webm", "mov"],
      };
    }

    return {
      folder,
      resource_type: "image",
      public_id: `${Date.now()}_${file.originalname.split(".")[0]}`,
      allowed_formats: ["jpg", "jpeg", "png", "webp"],
    };
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/webm",
      "video/quicktime",
    ];

    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid image type"), false);
    }
  },
});

export default upload;
