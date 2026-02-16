FROM node:20-slim AS base

RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy prisma schema from parent project
COPY prisma/schema.prisma ./prisma/schema.prisma

# Copy worker package files
COPY worker/package.json worker/package-lock.json* ./

RUN npm install --omit=dev

# Generate Prisma client
RUN npx prisma generate --schema=./prisma/schema.prisma

# Copy worker source
COPY worker/tsconfig.json ./tsconfig.json
COPY worker/src ./src

# Build TypeScript
RUN npx tsc

# ------- Production stage -------
FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/dist ./dist
COPY --from=base /app/package.json ./package.json

ENV NODE_ENV=production

EXPOSE 3001

CMD ["node", "dist/index.js"]
