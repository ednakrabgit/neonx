# =========================================================================
# Stage 1: Build Frontend Assets (Vite React Bundle)
# =========================================================================
FROM node:20-slim AS builder

WORKDIR /app

# Prevent Electron from downloading 200MB+ binaries during web build
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

# Copy package manifests for efficient Docker layer caching
COPY package*.json ./
COPY frontend/package*.json ./frontend/
COPY backend/package*.json ./backend/

# Install build dependencies
RUN npm install

# Copy frontend source code
COPY frontend ./frontend

# Build frontend production bundle with Vite
RUN npm run build --prefix frontend

# =========================================================================
# Stage 2: Production Server Runner (Ultra-fast & Lightweight)
# =========================================================================
FROM node:20-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

# Copy package manifests
COPY package*.json ./
COPY backend/package*.json ./backend/

# Install ONLY production backend runtime dependencies
RUN npm install --omit=dev

# Copy backend source code
COPY backend ./backend

# Copy compiled frontend assets from builder stage
COPY --from=builder /app/frontend/dist ./frontend/dist

# Expose backend port (Cloud Run sets PORT environment variable dynamically)
EXPOSE 5000

# Start production server
CMD ["node", "backend/server.js"]
