import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { v2 as cloudinary } from "cloudinary";
import dotenv from "dotenv";

dotenv.config();

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
  });
}

const delivery = { resource_type: "video", type: "authenticated" };

export async function uploadRecordingToCloudinary(filePath, captureId) {
  const publicId = `recapai/${captureId}`;
  const asset = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_chunked_stream({
      ...delivery,
      public_id: publicId,
      overwrite: false,
      timeout: 120000,
    }, (error, result) => {
      if (error) reject(error);
      else if (result?.done !== false) resolve(result);
    });
    pipeline(createReadStream(filePath), stream).catch(reject);
  });

  if (asset?.version && Number.isFinite(asset.duration)) return asset;
  // An interrupted worker may already have uploaded this deterministic public ID.
  return cloudinary.api.resource(publicId, delivery);
}

export function getRecordingPlaybackUrl(record) {
  if (!record.cloudinaryPublicId) return record.videoUrl ?? null;
  return cloudinary.url(record.cloudinaryPublicId, {
    ...delivery,
    secure: true,
    sign_url: true,
    format: "mp4",
    version: record.cloudinaryVersion,
  });
}
