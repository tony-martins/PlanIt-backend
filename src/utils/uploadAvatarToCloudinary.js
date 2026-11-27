
import cloudinary from "../configs/cloudinary.js";

const uploadAvatarToCloudinary = async (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "planit/avatars",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          public_id: result.public_id,
        });
      },
    );

    stream.end(fileBuffer);
  });
};

export default uploadAvatarToCloudinary;
