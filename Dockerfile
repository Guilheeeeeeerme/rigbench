FROM node:22-bookworm-slim

WORKDIR /app

COPY server ./server
COPY src/ai/types.ts ./src/ai/types.ts
COPY dist ./dist

ENV NODE_ENV=production
ENV RIGBENCH_HOST=0.0.0.0
ENV RIGBENCH_PORT=8787
ENV RIGBENCH_STATIC_DIR=/app/dist

USER node
EXPOSE 8787

CMD ["node", "--experimental-strip-types", "server/index.ts"]
