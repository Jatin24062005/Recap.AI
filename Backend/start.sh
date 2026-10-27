#!/bin/bash

set -e

echo "========================================"
echo "🚀 Starting RecapAI Container"
echo "========================================"

export DISPLAY=:99

# ========================================
# Xvfb
# ========================================

echo "🖥️ Starting Xvfb..."

Xvfb :99 \
    -screen 0 1920x1080x24 \
    -ac \
    +extension GLX \
    +render \
    -noreset &

sleep 2

# ========================================
# Fluxbox
# ========================================

echo "🪟 Starting Fluxbox..."

fluxbox -display :99 &

sleep 2

# ========================================
# PulseAudio
# ========================================

echo "🔊 Starting PulseAudio..."

pulseaudio \
    --start \
    --exit-idle-time=-1 \
    --daemonize=true \
    --log-target=stderr || true

sleep 2

# ========================================
# x11vnc
# ========================================

echo "🖥️ Starting x11vnc..."

x11vnc \
    -display :99 \
    -forever \
    -shared \
    -rfbport 5900 \
    -nopw \
    -noxdamage \
    -repeat \
    -quiet &

sleep 2

# ========================================
# noVNC
# ========================================

echo "🌐 Starting noVNC..."

websockify \
    --web=/usr/share/novnc \
    6080 \
    127.0.0.1:5900 &

sleep 3

# ========================================
# Check services
# ========================================

echo ""
echo "========================================"
echo "🔍 Checking services"
echo "========================================"

echo ""
echo "📡 Listening ports:"
ss -lntp || true

echo ""
echo "🖥️ Desktop processes:"
ps aux | grep -E "Xvfb|fluxbox|x11vnc|websockify" | grep -v grep || true

echo ""
echo "========================================"
echo "✅ RecapAI Desktop Ready"
echo "========================================"
echo "🖥️ VNC:   localhost:5900"
echo "🌐 noVNC: http://localhost:6080/vnc.html"
echo "🚀 API:   http://localhost:5000"
echo "========================================"
echo ""

# ========================================
# Start Node.js
# ========================================

exec npm start