FROM node:22-bookworm

WORKDIR /app

# Install Chromium + Chromedriver + Xvfb
RUN apt-get update && apt-get install -y \
    xvfb \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*
    # Install Google Chrome and its required dependencies inside the container
RUN apt-get update \
    && apt-get install -y wget gnupg \
    && wget -q -O - https://dl-ssl.google.com/linux/linux_signing_key.pub | apt-key add - \
    && sh -c 'echo "deb [arch=amd64] http://dl.google.com/linux/chrome/deb/ stable main" >> /etc/apt/sources.list.d/google.list' \
    && apt-get update \
    && apt-get install -y google-chrome-stable fonts-ipafont-gothic fonts-wqy-zenhei fonts-thai-tlwg fonts-kacst fonts-freefont-ttf libxss1 \
      --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./

RUN npm install
RUN npm install @roamhq/wrtc-linux-x64@0.10.0

COPY . .

EXPOSE 5000

CMD ["npm", "start"]