import express from 'express'
import { generateRecordingNotes, getBotStatus, getRecording, joinBot, listRecordings, retryRecordingUpload, stopBot } from '../controller/meetingController.js';
import { authMiddleware } from '../Middlware/middleware.js';

const router = express.Router();

router.route("/joinmeet").post(authMiddleware, joinBot);
router.get("/recordings", authMiddleware, listRecordings);
router.get("/recordings/:recordingId", authMiddleware, getRecording);
router.post("/recordings/:recordingId/notes", authMiddleware, generateRecordingNotes);
router.post("/recordings/:recordingId/retry", authMiddleware, retryRecordingUpload);
router.get("/:meetingId/status", authMiddleware, getBotStatus);
router.post("/:meetingId/stop", authMiddleware, stopBot);

export default router;
