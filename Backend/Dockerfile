FROM node:22-bookworm

WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive
ENV DISPLAY=:99
ENV CHROME_PATH=/usr/bin/google-chrome
ENV CHROME_PROFILE_PATH=/app/chrome-profile
ENV PUPPETEER_SKIP_DOWNLOAD=true

# System packages
RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    ca-certificates \
    xvfb \
    x11vnc \
    fluxbox \
    ffmpeg \
    pulseaudio \
    pulseaudio-utils \
    dbus \
    dbus-x11 \
    novnc \
    websockify \
    x11-utils \
    util-linux \
    libxss1 \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    fonts-ipafont-gothic \
    fonts-wqy-zenhei \
    fonts-thai-tlwg \
    fonts-kacst \
    fonts-freefont-ttf \
    fonts-liberation \
    fonts-noto-color-emoji \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Install Google Chrome
RUN wget -q -O - https://dl.google.com/linux/linux_signing_key.pub \
    | gpg --dearmor > /usr/share/keyrings/google.gpg \
    && echo "deb [arch=amd64 signed-by=/usr/share/keyrings/google.gpg] http://dl.google.com/linux/chrome/deb/ stable main" \
    > /etc/apt/sources.list.d/google.list \
    && apt-get update \
    && apt-get install -y google-chrome-stable \
    && rm -rf /var/lib/apt/lists/*

# Install the timestamped transcription worker in its own environment.
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/recapai-whisper \
    && /opt/recapai-whisper/bin/pip install --no-cache-dir faster-whisper==1.2.1

ENV WHISPER_PYTHON=/opt/recapai-whisper/bin/python
ENV HF_HOME=/var/cache/recapai-models
ENV HF_HUB_DISABLE_XET=1

# Copy package files first
COPY package*.json ./

# Install the locked runtime dependencies, including the platform's wrtc binary
RUN npm ci --omit=dev

# Copy application
COPY . .

# Create recordings directory
RUN mkdir -p /app/recordings

# Copy startup script
COPY start.sh /start.sh

# Make startup script executable
RUN sed -i 's/\r$//' /start.sh && chmod +x /start.sh

# Ports
EXPOSE 5000

# Start everything
CMD ["/start.sh"]
