import { stat } from "node:fs/promises";
import { getRecordingPath } from "../controller/Recoder.js";
import { Recording } from "../models/recording.model.js";
import { uploadRecordingToCloudinary } from "../utils/cloudinary.js";
import { queueRecordingNotes } from "./recordingNotes.js";

const jobs = new Map();

async function processRecording(record) {
  const recordingPath = getRecordingPath(record.captureId);
  if (!record.cloudinaryPublicId) {
    await record.updateOne({ status: "uploading" });
    try {
      const uploaded = await uploadRecordingToCloudinary(recordingPath, record.captureId);
      const uploadedFields = {
        status: "ready",
        cloudinaryPublicId: uploaded.public_id,
        cloudinaryVersion: uploaded.version,
        duration: Number.isFinite(uploaded.duration) ? Math.round(uploaded.duration) : null,
        ...(record.transcriptStatus !== "ready" && { transcriptStatus: "processing" }),
      };
      await record.updateOne(uploadedFields);
      record.set(uploadedFields);
    } catch (error) {
      await record.updateOne({ status: "upload_failed" });
      console.error(`[Recording ${record.id}] Cloudinary upload failed:`, error.message || error.http_code);
      return;
    }
  }

  await queueRecordingNotes(record);
}

export function queueRecording(record) {
  if (jobs.has(record.id)) return jobs.get(record.id);
  const job = processRecording(record)
    .catch((error) => console.error(`[Recording ${record.id}] Processing failed:`, error.message))
    .finally(() => jobs.delete(record.id));
  jobs.set(record.id, job);
  return job;
}

export async function recoverRecordings(startedAt) {
  const pending = Recording.find({
    createdAt: { $lt: startedAt },
    captureId: { $exists: true },
    status: { $in: ["recording", "uploading", "upload_failed"] },
  }).cursor();

  for await (const record of pending) {
    const file = await stat(getRecordingPath(record.captureId)).catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    if (file?.isFile() && file.size > 0) {
      await queueRecording(record);
    } else {
      await record.updateOne({ status: "failed" });
    }
  }

  const pendingNotes = Recording.find({ status: "ready", $or: [
    { transcriptStatus: "processing" },
    { summaryStatus: "processing" },
  ] }).cursor();
  for await (const record of pendingNotes) await queueRecordingNotes(record);
}
