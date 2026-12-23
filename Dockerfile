FROM node:22-slim AS web
WORKDIR /web
COPY client/package.json ./
RUN npm install
COPY client/ ./
RUN npm run build

FROM node:22-slim
WORKDIR /srv/server
COPY server/package.json ./
RUN npm install --omit=dev
COPY server/src ./src
COPY --from=web /web/dist ../client/dist
USER node
CMD ["node", "src/index.js"]
