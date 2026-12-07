FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV SERVE_CLIENT=true
ENV PORT=4000

EXPOSE 4000

CMD ["node", "server/src/index.js"]
