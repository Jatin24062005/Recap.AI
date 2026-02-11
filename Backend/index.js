import express from "express";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import meetingRoutes from "./Routes/meetingRoutes.js";
import userRoutes from "./Routes/userRoutes.js"; // Import user routes
import cors from "cors"; // Import CORS middleware
import wrtc from "wrtc";
const { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } = wrtc;
const app = express();

dotenv.config();
connectDB();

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


app.use(express.json());

let pc; // single session for now (you can expand later)
let backendIceCandidates = [];
//
// 🔹 OFFER ENDPOINT
//
app.post("/webrtc/offer", async (req, res) => {
  console.log("🔥 OFFER RECEIVED");

  try {
    const chromeDescription = req.body;
    backendIceCandidates = [];

    pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
    });

    pc.ontrack = (event) => {
      console.log("🎧 Track received:", event.track.kind);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log("📡 Backend ICE candidate ready");
        backendIceCandidates.push(event.candidate);
      }
    };

    await pc.setRemoteDescription(chromeDescription);

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    // Wait a little for ICE gathering
    await new Promise(resolve => setTimeout(resolve, 2000));

    res.json({
      ...pc.localDescription,
      backendIceCandidates
    });

  } catch (err) {
    console.error("❌ Offer error:", err);
    res.status(500).send("Error handling offer");
  }
});


//
// 🔹 ICE ENDPOINT
//
app.post("/webrtc/ice", async (req, res) => {
  console.log("🔥 ICE RECEIVED");

  try {
    const candidate = req.body;

    if (pc) {
      await pc.addIceCandidate(candidate);
      console.log("📡 ICE candidate added from Chrome");
    }

    res.sendStatus(200);

  } catch (err) {
    console.error("❌ ICE error:", err);
    res.status(500).send("Error adding ICE");
  }
});



app.listen(process.env.PORT || 8000, () => {
  console.log("🚀 Media server running on port 5000");
  console.log(`Server is Running At Port ${process.env.PORT || 8000}`);
});
