FROM node:22-bookworm-slim

# Chromium para renderizar os slides + fontes básicas
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium fonts-noto-color-emoji fonts-liberation ca-certificates ffmpeg \
    && rm -rf /var/lib/apt/lists/*
ENV CHROMIUM_PATH=/usr/bin/chromium
ENV OUT_DIR=/app/data/out CONTENT_DIR=/app/data/content

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

ENV PORT=3000
EXPOSE 3000
CMD ["node", "bot.mjs"]
