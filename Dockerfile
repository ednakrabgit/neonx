# Use official Node.js light image
FROM node:20-slim

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY frontend/package*.json ./frontend/
COPY backend/package*.json ./backend/

# Install dependencies
RUN npm install

# Copy application source code
COPY . .

# Build the frontend assets
RUN npm run build

# Expose the port (Cloud Run will override this with PORT env)
EXPOSE 5000

# Start the Node.js backend
CMD ["npm", "start"]
