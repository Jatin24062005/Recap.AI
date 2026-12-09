import { spawn } from "node:child_process";
import { mkdir, rename } from "node:fs/promises";
import path from "node:path";

export function getRecordingPath(captureId) {
  const outputDir = process.env.OUTPUT_DIR || "/tmp/recordings";
  return path.join(outputDir, `${captureId}.mp4`);
}

export default class Recorder {
  constructor(meetingId) {
    this.outputPath = getRecordingPath(meetingId);
    this.partialPath = this.outputPath.replace(/\.mp4$/, ".partial.mp4");
  }

  async start() {
    await mkdir(path.dirname(this.outputPath), { recursive: true });
    const display = process.env.DISPLAY || ":99";
    const ffmpeg = spawn("ffmpeg", [
      "-loglevel", "warning",
      "-progress", "pipe:1",
      "-f", "x11grab", "-framerate", "24", "-video_size", "1920x1080", "-i", `${display}.0`,
      "-f", "pulse", "-i", "Virtual_Sink.monitor",
      "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-crf", "28",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart", "-n", this.partialPath,
    ]);
    this.process = ffmpeg;

    let diagnostics = "";
    ffmpeg.stderr.setEncoding("utf8");
    ffmpeg.stderr.on("data", (data) => { diagnostics = (diagnostics + data).slice(-2000); });
    ffmpeg.stdin.on("error", () => {});
    this.finished = new Promise((resolve) => {
      ffmpeg.once("error", resolve);
      ffmpeg.once("close", (code, signal) => {
        resolve(code === 0 ? null : new Error(`FFmpeg exited (${code ?? signal}). ${diagnostics.trim()}`));
      });
    });

    let startupTimeout;
    const ready = new Promise((resolve, reject) => {
      ffmpeg.stdout.on("data", (data) => {
        if (/^frame=\s*[1-9]\d*/m.test(data.toString())) resolve();
      });
      startupTimeout = setTimeout(() => reject(new Error(`FFmpeg did not start recording. ${diagnostics.trim()}`)), 20000);
    });
    try {
      await Promise.race([ready, this.finished.then((error) => {
        throw error ?? new Error("FFmpeg exited before recording started.");
      })]);
    } catch (error) {
      ffmpeg.kill("SIGKILL");
      await this.finished;
      throw error;
    } finally {
      clearTimeout(startupTimeout);
      ffmpeg.stdout.removeAllListeners("data");
      ffmpeg.stdout.resume();
    }
  }

  async stop() {
    this.process.stdin.end("q\n");
    const timeout = setTimeout(() => this.process.kill("SIGKILL"), 30000);
    try {
      const error = await this.finished;
      if (error) throw error;
      await rename(this.partialPath, this.outputPath);
      return this.outputPath;
    } finally {
      clearTimeout(timeout);
    }
  }
}
