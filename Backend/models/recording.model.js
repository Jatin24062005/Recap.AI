import mongoose from 'mongoose';

const transcriptCueSchema = new mongoose.Schema({
  start: { type: Number, required: true },
  end: { type: Number, required: true },
  text: { type: String, required: true },
}, { _id: false });

const recordingSchema = new mongoose.Schema(
{
  title: {
    type: String,
    required: true,
  },
  meetUrl: {
    type: String,
  },
  videoUrl: {
    type: String,
  },
  captureId: {
    type: String,
    unique: true,
    sparse: true,
    match: /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i,
  },
  status: {
    type: String,
    enum: ['recording', 'uploading', 'ready', 'upload_failed', 'failed'],
  },
  stopReason: {
    type: String,
    enum: ['manual', 'meeting_ended', 'meeting_failed', 'browser_closed', 'time_limit', 'capture_ended', 'shutdown'],
  },
  cloudinaryPublicId: String,
  cloudinaryVersion: Number,
  summaryStatus: {
    type: String,
    enum: ['processing', 'ready', 'failed'],
  },
  transcript: {
    type: String,
  },
  transcriptStatus: {
    type: String,
    enum: ['processing', 'ready', 'failed'],
  },
  transcriptCues: { type: [transcriptCueSchema], default: undefined },
  summary: String,
  summaryError: String,
  duration: {
    type: Number, // in seconds
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
},
{
  timestamps: true,
}
);

recordingSchema.index({ user: 1, createdAt: -1 });

export const Recording = mongoose.model('Recording', recordingSchema);
