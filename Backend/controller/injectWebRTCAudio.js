export async function injectWebRTCAudio(driver) {
  await driver.executeScript(() => {
    window.__recapAudioChunks = [];

    const OriginalAddTrack = RTCPeerConnection.prototype.addTrack;

    RTCPeerConnection.prototype.addTrack = function (track, stream) {
      if (track.kind === 'audio') {
        console.log('🎧 Recap.ai audio track detected');

        const audioContext = new AudioContext({ sampleRate: 48000 });
        const source = audioContext.createMediaStreamSource(
          new MediaStream([track])
        );

        const processor = audioContext.createScriptProcessor(4096, 1, 1);

        processor.onaudioprocess = (event) => {
          const data = event.inputBuffer.getChannelData(0);
          // store raw audio samples
          window.__recapAudioChunks.push(Array.from(data));
        };

        source.connect(processor);
        processor.connect(audioContext.destination);
      }

      return OriginalAddTrack.apply(this, arguments);
    };
  });
}
