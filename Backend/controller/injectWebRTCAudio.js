export async function injectWebRTCAudio(driver) {
  console.log("Injecting WebRTC audio...");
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

    window.forwardToBackend = async function (offerUrl, iceUrl) {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
      });

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          fetch(iceUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(event.candidate)
          });
        }
      };

      window.__recapStream.getTracks().forEach(track => {
        pc.addTrack(track, window.__recapStream);
      });

      const description = await pc.createOffer();
      await pc.setLocalDescription(description);

      const response = await fetch(offerUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pc.localDescription)
      });

      const answerData = await response.json();

      await pc.setRemoteDescription(answerData);
      
      // Add backend ICE candidates
      if (answerData.backendIceCandidates) {
        answerData.backendIceCandidates.forEach(candidate => {
          pc.addIceCandidate(candidate);
        });
      }
      

      console.log("🚀 Streaming started");
    };

  });
}
