FROM node:20-slim

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --production=false

COPY tsconfig.json ./
COPY src/ src/
RUN npx tsc

COPY public/ public/

RUN npm prune --production

EXPOSE 5050
ENV PORT=5050
CMD ["node", "dist/index.js"]
