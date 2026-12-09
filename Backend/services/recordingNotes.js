import { stat, writeFile } from "node:fs/promises";
import { isSummaryConfigured, summarizeTranscript, transcribeRecording } from "../controller/GenerateTranscriptAndSummary.js";
import { getRecordingPath } from "../controller/Recoder.js";
import { getRecordingPlaybackUrl } from "../utils/cloudinary.js";

const jobs = new Map();
let worker = Promise.resolve();

async function audioSource(record) {
  if (record.captureId) {
    const filename = getRecordingPath(record.captureId);
    if ((await stat(filename).catch(() => null))?.isFile()) return filename;
  }
  const url = URL.parse(getRecordingPlaybackUrl(record) ?? "");
  if (url?.origin !== "https://res.cloudinary.com" || !url.pathname.includes("/video/")) {
    throw new Error("The recording audio could not be located.");
  }
  return url.href;
}

async function saveSidecar(record, suffix, text) {
  if (!record.captureId) return;
  const filename = getRecordingPath(record.captureId).replace(/\.mp4$/, suffix);
  await writeFile(filename, `${text}\n`).catch((error) => {
    console.warn(`[Recording ${record.id}] Could not write ${suffix}:`, error.code);
  });
}

async function generateNotes(record, shouldTranscribe, shouldSummarize) {
  let transcript = record.transcript ?? "";
  if (shouldTranscribe) {
    try {
      const transcriptCues = await transcribeRecording(await audioSource(record));
      transcript = transcriptCues.map((cue) => cue.text).join("\n");
      await record.updateOne({ transcript, transcriptCues, transcriptStatus: "ready" });
      await saveSidecar(record, ".transcript.txt", transcript);
    } catch (error) {
      await record.updateOne({ transcriptStatus: "failed", ...(shouldSummarize && { summaryStatus: null }) });
      console.error(`[Recording ${record.id}] ${error.message}`, error.cause?.stderr?.trim().split("\n").at(-1) ?? "");
      return;
    }
  }

  if (!shouldSummarize) return;
  try {
    const summary = transcript.trim() ? await summarizeTranscript(transcript) : "";
    await record.updateOne({ summary, summaryStatus: "ready", summaryError: null });
    if (summary) await saveSidecar(record, ".summary.md", summary);
  } catch (error) {
    const summaryError = error.status === 401 ? "invalid_key"
      : ["credit_balance_exhausted", "insufficient_quota"].includes(error.providerCode) ? "credits_exhausted"
      : error.status === 429 ? "rate_limit" : "provider_error";
    await record.updateOne({ summaryStatus: "failed", summaryError });
    console.error(`[Recording ${record.id}] ${error.message}`);
  }
}

export function queueRecordingNotes(record) {
  if (jobs.has(record.id)) return jobs.get(record.id);
  const shouldTranscribe = record.transcriptStatus !== "ready";
  const shouldSummarize = !record.summary && record.summaryStatus !== "ready" && isSummaryConfigured();
  if (!shouldTranscribe && !shouldSummarize) {
    if (record.summaryStatus === "processing") {
      return record.updateOne({ summaryStatus: record.summary ? "ready" : null }).then(() => false);
    }
    return Promise.resolve(false);
  }

  const accepted = record.updateOne({
    ...(shouldTranscribe && { transcriptStatus: "processing" }),
    ...(shouldSummarize && { summaryStatus: "processing", summaryError: null }),
    ...(!shouldSummarize && record.summaryStatus === "processing" && { summaryStatus: null }),
  }).then(() => true);

  const completed = worker.then(async () => {
    await accepted;
    await generateNotes(record, shouldTranscribe, shouldSummarize);
  }).catch((error) => console.error(`[Recording ${record.id}] Notes job failed:`, error.message))
    .finally(() => jobs.delete(record.id));

  worker = completed;
  jobs.set(record.id, accepted);
  return accepted;
}
