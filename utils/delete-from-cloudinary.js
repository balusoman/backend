import cloudinary from "./cloudinary.js";

const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;

  await cloudinary.uploader.destroy(publicId);
};

export default deleteFromCloudinary;
