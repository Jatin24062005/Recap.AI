FROM node:22-bookworm

WORKDIR /app

COPY package*.json ./

RUN npm install
RUN npm install @roamhq/wrtc-linux-x64@0.10.0

COPY . .
EXPOSE 5000

CMD ["npm", "start"]