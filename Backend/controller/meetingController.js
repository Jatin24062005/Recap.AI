import RecapAI, { isRecording, MeetingBotError, stopMeeting } from "./MainController.js";
import mongoose from "mongoose";
import { Recording } from "../models/recording.model.js";
import { queueRecording } from "../services/recordingStorage.js";
import { queueRecordingNotes } from "../services/recordingNotes.js";
import { isSummaryConfigured } from "./GenerateTranscriptAndSummary.js";
import { getRecordingPlaybackUrl } from "../utils/cloudinary.js";

function sendBotError(res, error) {
  if (error instanceof MeetingBotError) {
    return res.status(error.status).json({ code: error.code, error: error.message });
  }
  console.error("Meet bot error:", error.message);
  return res.status(500).json({ error: "The bot could not complete the recording request." });
}

export async function joinBot(req, res) {
  try {
    const { meetingId, record } = await RecapAI(req.body?.url, req.user.id);
    return res.status(200).json({ message: "Bot launched", meetingId, recording: recordingSummary(record) });
  } catch (error) {
    return sendBotError(res, error);
  }
}

export function getBotStatus(req, res) {
  return res.json({ recording: isRecording(req.user.id, req.params.meetingId) });
}

export async function stopBot(req, res) {
  try {
    await stopMeeting(req.user.id, req.params.meetingId);
    return res.json({ message: "Recording saved and queued for upload", meetingId: req.params.meetingId });
  } catch (error) {
    return sendBotError(res, error);
  }
}

function recordingSummary(record) {
  const status = record.status ?? (record.videoUrl ? "ready" : "failed");
  return {
    id: record._id.toString(),
    meetingId: record.captureId ?? null,
    title: record.title,
    createdAt: record.createdAt,
    duration: record.duration ?? null,
    status,
    stopReason: record.stopReason ?? null,
    storedInCloudinary: status === "ready" && Boolean(record.cloudinaryPublicId),
  };
}

async function findOwnedRecording(req) {
  if (!mongoose.isObjectIdOrHexString(req.params.recordingId)) return null;
  return Recording.findOne({ _id: req.params.recordingId, user: req.user.id });
}

export async function listRecordings(req, res) {
  try {
    const records = await Recording.find({ user: req.user.id })
      .select("title captureId createdAt duration status videoUrl stopReason cloudinaryPublicId")
      .sort({ createdAt: -1, _id: -1 }).lean();
    return res.set("Cache-Control", "private, no-store").json(records.map(recordingSummary));
  } catch (error) {
    return sendBotError(res, error);
  }
}

export async function getRecording(req, res) {
  try {
    const record = await findOwnedRecording(req);
    if (!record) return res.status(404).json({ error: "Recording not found." });
    const details = recordingSummary(record);
    return res.set("Cache-Control", "private, no-store").json({
      ...details,
      videoUrl: details.status === "ready" ? getRecordingPlaybackUrl(record) : null,
      transcript: record.transcript ?? null,
      transcriptCues: record.transcriptCues ?? [],
      transcriptStatus: record.transcriptStatus ?? null,
      summary: record.summary ?? null,
      summaryStatus: record.summaryStatus ?? null,
      summaryError: record.summaryError ?? null,
      summaryConfigured: isSummaryConfigured(),
    });
  } catch (error) {
    return sendBotError(res, error);
  }
}

export async function generateRecordingNotes(req, res) {
  try {
    const record = await findOwnedRecording(req);
    if (!record) return res.status(404).json({ error: "Recording not found." });
    if (recordingSummary(record).status !== "ready") {
      return res.status(409).json({ error: "The video needs to finish uploading before notes can be generated." });
    }
    const queued = await queueRecordingNotes(record);
    return res.status(queued ? 202 : 200).json({ queued });
  } catch (error) {
    return sendBotError(res, error);
  }
}

export async function retryRecordingUpload(req, res) {
  try {
    const record = await findOwnedRecording(req);
    if (!record) return res.status(404).json({ error: "Recording not found." });
    if (record.status === "uploading") return res.status(202).json(recordingSummary(record));
    if (!record.captureId || record.status !== "upload_failed") {
      return res.status(409).json({ error: "This recording cannot be uploaded again." });
    }
    const pending = await Recording.findOneAndUpdate(
      { _id: record._id, user: req.user.id, status: "upload_failed" },
      { status: "uploading" },
      { new: true },
    );
    if (!pending) return res.status(409).json({ error: "The recording status changed. Refresh the recording list." });
    void queueRecording(pending);
    return res.status(202).json(recordingSummary(pending));
  } catch (error) {
    return sendBotError(res, error);
  }
}
