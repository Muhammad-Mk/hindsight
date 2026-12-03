# Production image (see compose.prod.yaml). Runs as the unprivileged "node" user.
FROM node:24-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package*.json ./
RUN npm ci --include=dev
COPY --chown=node:node . .
RUN npm run build
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate.mjs && npm start"]
