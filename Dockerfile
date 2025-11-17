FROM node:20-alpine

# Working directory
WORKDIR /app

# Install production dependencies first for better layer caching
COPY package*.json ./
RUN npm install --production

# Copy source
COPY . .

# Expose application port (matches PORT env or default 3000)
EXPOSE 3000

ENV NODE_ENV=production

# Start the server
CMD ["node", "server.js"]
