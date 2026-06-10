export async function injectWebRTCAudio(driver) {
  console.log("Injecting WebRTC audio...");
  // wait fpr 10 sec quietly for RTCPeerConnection to be defined
  try {
    await driver.wait(10000, "RTCPeerConnection not found");
  } catch {
    console.error("❌ RTCPeerConnection not found after waiting.");
  }
  await driver.executeScript(() => {

    window.__recapStream = new MediaStream();

    const originalAddTrack = RTCPeerConnection.prototype.addTrack;

    RTCPeerConnection.prototype.addTrack = function (track, stream) {
      if (track.kind === "audio") {
        console.log("🎧 Audio intercepted");
        window.__recapStream.addTrack(track);
      }
      return originalAddTrack.apply(this, arguments);
    };

    window.forwardToBackend = async function (offerUrl, iceUrl, backendIceUrl) {
      console.log("✅ forwardToBackend() called with URLs:", { offerUrl, iceUrl, backendIceUrl });

      // Use a STUN server so the browser side gathers viable ICE candidates
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
        ],
      });
    
      // Send Chrome ICE immediately
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          console.log("🌐 Browser ICE candidate:", event.candidate);
          fetch(iceUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(event.candidate)
          }).catch((err) => {
            console.error("❌ Failed to send ICE to backend:", err);
          });
        } else {
          // null candidate means gathering finished
          console.log("✅ ICE gathering complete on browser side");
        }
      };
    
      // Debug states
      pc.onconnectionstatechange = () => {
        console.log("Connection state:", pc.connectionState);
      };
    
      pc.oniceconnectionstatechange = () => {
        console.log("ICE state:", pc.iceConnectionState);
      };
    
      // Add intercepted tracks
      window.__recapStream.getTracks().forEach(track => {
        pc.addTrack(track, window.__recapStream);
      });

      if (window.__recapStream.getTracks().length === 0) {
        console.warn("⚠️ No audio tracks found in __recapStream; adding a dummy audio transceiver so ICE still runs.");
        pc.addTransceiver("audio", { direction: "sendrecv" });
      }
    
      // Create offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
    
      const response = await fetch(offerUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pc.localDescription)
      });
    
      const answer = await response.json();
      await pc.setRemoteDescription(answer);
    
      // Poll backend ICE (Trickle ICE)
      setInterval(async () => {
        const res = await fetch(backendIceUrl);
        const candidates = await res.json();
    
        candidates.forEach(candidate => {
          pc.addIceCandidate(candidate);
        });
      }, 500);
    
      console.log("🚀 Streaming started");
    };
    

  });
}
