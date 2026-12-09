import express from "express";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import meetingRoutes from "./Routes/meetingRoutes.js";
import { shutdownMeetingBot } from "./controller/MainController.js";
import { recoverRecordings } from "./services/recordingStorage.js";
import userRoutes from "./Routes/userRoutes.js"; // Import user routes
import cors from "cors"; // Import CORS middleware
import wrtc from "@roamhq/wrtc";
import path from "path";
import os from "os";
const { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } = wrtc;
const app = express();

dotenv.config();
const startedAt = new Date();
connectDB().then((connection) => {
  if (connection) return recoverRecordings(startedAt);
}).catch((error) => console.error("Recording recovery failed:", error.message));

app.use(express.json()); // ✅ This enables parsing JSON bodies
app.use(cors({
  origin: true,
  credentials: true
}));


app.get("/", (req, res) => {
  res.send("Hello Gagan Sir!");
});

app.use("/meeting", meetingRoutes); // ✅ All /meeting routes handled here
app.use("/user", userRoutes); // ✅ All /user routes handled here

  
  let pc = null;
  let backendIceCandidates = [];
  
  /**
   * 🔥 OFFER ENDPOINT
   */
  app.post("/webrtc/offer", async (req, res) => {
    console.log("🔥 OFFER RECEIVED");
  
    try {
      // Use a STUN server so both sides can discover reachable ICE candidates
      pc = new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
        ],
      });
  
      // When track arrives
      pc.ontrack = (event) => {
        console.log("🎧 Track received:", event.track.kind);
      };
  
      // Trickle ICE from backend
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log("📡 Backend ICE generated");
          backendIceCandidates.push(event.candidate);
        }
      };
  
      // Wrap plain JSON in a proper RTCSessionDescription for wrtc
      await pc.setRemoteDescription(
        new RTCSessionDescription(req.body)
      );
  
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
  
      res.json(pc.localDescription);
  
    } catch (err) {
      console.error("❌ Offer error:", err);
      res.status(500).send("Error handling offer");
    }
  });
  
  /**
   * 🔥 ICE FROM CHROME
   */
  app.post("/webrtc/ice", async (req, res) => {
    console.log("🔥 ICE RECEIVED FROM CHROME");
  
    try {
      if (pc) {
        // Guard against empty body / null candidate
        if (req.body && Object.keys(req.body).length > 0) {
          await pc.addIceCandidate(
            new RTCIceCandidate(req.body)
          );
          console.log("📡 ICE added to backend");
        } else {
          console.log("⚠️ Empty ICE candidate payload, skipping");
        }
      }
      res.sendStatus(200);
    } catch (err) {
      console.error("❌ ICE error:", err);
      res.sendStatus(500);
    }
  });
  
  /**
   * 🔥 BACKEND ICE POLLING
   */
  app.get("/webrtc/backend-ice", (req, res) => {
    const candidates = backendIceCandidates;
    backendIceCandidates = []; // clear after sending
    res.json(candidates);
  });
  


const port = process.env.PORT || 8000;

const server = app.listen(port, () => {
  console.log(`🚀 Media server running on port ${port}`);
  console.log(`Server is Running At Port ${port}`);
});

async function shutdown() {
  server.close();
  try {
    await shutdownMeetingBot();
  } catch (error) {
    console.error("Meet bot shutdown failed:", error.message);
    process.exit(1);
  }
  process.exit(0);
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
