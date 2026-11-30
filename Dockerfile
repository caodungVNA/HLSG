# TrackerRT – one image serving:
#   /            web live map + contributor editor + moderator dashboard (React)
#   /app/        the cross-platform Flutter app compiled for the web (same app as Android/iOS/desktop)
#   /api, /socket.io   REST API + realtime
# Build:  docker build -t trackerrt .
# Run:    docker run -p 8080:8080 -v trackerrt-data:/data --env-file .env trackerrt

FROM node:24-alpine AS web
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM ghcr.io/cirruslabs/flutter:stable AS flutter
WORKDIR /src/app
COPY app/pubspec.yaml app/pubspec.lock* ./
RUN flutter pub get
COPY app/ ./
# Same-origin API: the Flutter web app talks to the server that serves it (Uri.base.origin).
RUN flutter build web --release --base-href /app/ --no-pub

FROM node:24-alpine AS server
WORKDIR /src/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY server/ ./
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
# OS packages with security fixes newer than the base image (OpenSSL libcrypto3/libssl3, zlib): upgraded on every build
RUN apk upgrade --no-cache libcrypto3 libssl3 zlib
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data \
    WEB_DIST=/app/web \
    FLUTTER_WEB_DIST=/app/flutter
WORKDIR /app/server
COPY --from=server /src/server/node_modules ./node_modules
COPY --from=server /src/server/dist ./dist
COPY --from=server /src/server/package.json ./package.json
COPY --from=web /src/web/dist /app/web
COPY --from=flutter /src/app/build/web /app/flutter
RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health >/dev/null || exit 1
CMD ["node", "dist/index.js"]
