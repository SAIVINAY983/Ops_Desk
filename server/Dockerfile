FROM node:22-alpine

WORKDIR /app

# Install production dependencies deterministically
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy backend source only (.env and tests excluded via .dockerignore)
COPY src ./src

ENV NODE_ENV=production
ENV PORT=5000

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/api/health/ready').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
