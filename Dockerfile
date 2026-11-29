FROM node:20-slim AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:20-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY package.json package-lock.json ./
COPY scripts/prod-dependencies.mjs ./scripts/
RUN npm ci --omit=dev --ignore-scripts && node scripts/prod-dependencies.mjs --prune
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/public ./public
COPY --from=builder /app/data ./data
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
