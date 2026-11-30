# Runtime-only image for TrackerRT: everything is already compiled by CI, so building this image only copies files
# (a few seconds of CPU) – suitable for small shared plans such as MatBao Vibe Host Basic.
FROM node:24-alpine
# OS packages with security fixes newer than the base image (OpenSSL libcrypto3/libssl3, zlib): upgraded on every build
RUN apk upgrade --no-cache libcrypto3 libssl3 zlib
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/srv/trackerrt \
    NODE_OPTIONS=--max-old-space-size=1200 \
    MAX_LOADED_TILES=60
WORKDIR /app
COPY --chown=node:node . .
# Persistent data (SQLite database, uploaded photos, road-graph cache, 2FA key). Declare /srv/trackerrt as the
# host's persistent data path; the empty volume is seeded from this directory, so it stays owned by `node`.
RUN mkdir -p /srv/trackerrt && chown -R node:node /srv/trackerrt
USER node
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health >/dev/null || exit 1
CMD ["node", "server/dist/index.js"]
