# Runtime-only image for TrackerRT: everything is already compiled by CI, so building this image only copies files
# (a few seconds of CPU) – suitable for small shared plans such as MatBao Vibe Host Basic.
FROM node:24-alpine
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data \
    NODE_OPTIONS=--max-old-space-size=448 \
    PRELOAD_BBOX=off \
    MAX_LOADED_TILES=60
WORKDIR /app
COPY --chown=node:node . .
RUN mkdir -p /data && chown -R node:node /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health >/dev/null || exit 1
CMD ["node", "server/dist/index.js"]
