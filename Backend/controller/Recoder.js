import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const DISPLAY = process.env.DISPLAY || ":99";
const PULSE_SINK = "Virtual_Sink";
const OUTPUT_DIR = process.env.OUTPUT_DIR || "/tmp/recordings";

class Recorder {
  constructor(meetingId) {
    this.meetingId = meetingId;
    this.outputPath = path.join(OUTPUT_DIR, `${meetingId}.mp4`);
    this.ffmpegProcess = null;
    this.isRecording = false;

    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }
  }

  start() {
    return new Promise((resolve, reject) => {
      if (this.isRecording) {
        return reject(new Error("Recording already in progress"));
      }

      console.log(`[Recorder] Starting recording → ${this.outputPath}`);

      // FFmpeg grabs the Xvfb virtual display + PulseAudio virtual sink
      this.ffmpegProcess = spawn("ffmpeg", [
        "-loglevel", "warning",

        // Video input: Xvfb virtual display
        "-f", "x11grab",
        "-framerate", "24",
        "-video_size", "1920x1080",
        "-i", `${DISPLAY}.0`,

        // Audio input: PulseAudio virtual sink monitor
        "-f", "pulse",
        "-i", `${PULSE_SINK}.monitor`,

        // Video codec: fast H.264
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-pix_fmt", "yuv420p",
        "-crf", "28",           // Quality: lower = better (18–28 is good range)

        // Audio codec
        "-c:a", "aac",
        "-b:a", "128k",

        // Overwrite if file exists, mp4 output
        "-y",
        this.outputPath,
      ]);

      this.ffmpegProcess.stderr.on("data", (data) => {
        // FFmpeg writes progress to stderr even without errors
        const msg = data.toString();
        if (msg.includes("Error") || msg.includes("error")) {
          console.error("[FFmpeg]", msg.trim());
        }
      });

      this.ffmpegProcess.on("error", (err) => {
        console.error("[Recorder] Failed to spawn FFmpeg:", err.message);
        this.isRecording = false;
        reject(err);
      });

      this.ffmpegProcess.on("exit", (code, signal) => {
        this.isRecording = false;
        if (code === 0 || signal === "SIGINT") {
          console.log(`[Recorder] FFmpeg exited cleanly. File: ${this.outputPath}`);
        } else {
          console.error(`[Recorder] FFmpeg exited with code ${code}`);
        }
      });

      // Give FFmpeg ~2s to initialise before declaring success
      setTimeout(() => {
        if (this.ffmpegProcess && !this.ffmpegProcess.killed) {
          this.isRecording = true;
          console.log("[Recorder] Recording confirmed started.");
          resolve(this.outputPath);
        } else {
          reject(new Error("FFmpeg process died immediately after spawn"));
        }
      }, 2000);
    });
  }

  stop() {
    return new Promise((resolve) => {
      if (!this.ffmpegProcess || !this.isRecording) {
        console.warn("[Recorder] stop() called but nothing is recording.");
        return resolve(null);
      }

      console.log("[Recorder] Stopping recording (SIGINT → graceful mp4 close)...");

      // SIGINT lets FFmpeg flush + properly close the mp4 container
      // SIGKILL would produce a corrupt file
      this.ffmpegProcess.kill("SIGINT");

      // Wait for FFmpeg to finish flushing
      this.ffmpegProcess.on("exit", () => {
        console.log(`[Recorder] File saved: ${this.outputPath}`);
        resolve(this.outputPath);
      });

      // Force kill after 15s if it hangs
      setTimeout(() => {
        if (this.ffmpegProcess && !this.ffmpegProcess.killed) {
          console.warn("[Recorder] Force-killing FFmpeg after timeout.");
          this.ffmpegProcess.kill("SIGKILL");
          resolve(this.outputPath);
        }
      }, 15000);
    });
  }

  getOutputPath() {
    return this.outputPath;
  }
}

export default Recorder; //default