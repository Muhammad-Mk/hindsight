# Production image: docker build -t hindsight . && docker run --env-file .env.local -p 3000:3000 -v hindsight-data:/app/data hindsight
FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
