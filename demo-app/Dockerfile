# Standalone Student Attendance Portal (Demo Target Service)
FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json tsconfig.json ./
COPY src ./src

RUN npm install && npm run build && npm prune --omit=dev

ENV PORT=4100
ENV HOST=0.0.0.0

EXPOSE 4100

CMD ["node", "dist/server.js"]
