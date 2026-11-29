# Portable Node.js 22 container for CareCycle (frontend dist + Express + SQLite)
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_PATH=/app/server/data/carecycle.db

EXPOSE 3001

CMD ["node", "server/index.js"]

