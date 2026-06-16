#!/bin/bash
set -e

echo "==> [entrypoint] Starting virtual display (Xvfb)..."
Xvfb :99 -screen 0 1920x1080x24 -ac +extension GLX +render -noreset &
export DISPLAY=:99

# Wait for Xvfb to be ready
sleep 1

echo "==> [entrypoint] Starting virtual audio (PulseAudio)..."
pulseaudio --start --exit-idle-time=-1 --daemonize=true

# Create a null audio sink (virtual soundcard)
pactl load-module module-null-sink sink_name=Virtual_Sink sink_properties=device.description=Virtual_Sink

# Route all audio to this virtual sink by default
pactl set-default-sink Virtual_Sink

echo "==> [entrypoint] Virtual environment ready."
echo "    DISPLAY=$DISPLAY"
echo "    PulseAudio sink: Virtual_Sink"

echo "==> [entrypoint] Starting RecapAI bot..."
exec node /app/src/bot.js
