#!/usr/bin/env bash
# FireOS local development setup script
# Run once after cloning: bash infrastructure/scripts/setup-dev.sh

set -euo pipefail

echo "=== FireOS Dev Setup ==="

# Check prerequisites
command -v node >/dev/null 2>&1 || { echo "ERROR: Node.js >= 20 required"; exit 1; }
command -v pnpm >/dev/null 2>&1 || { echo "ERROR: pnpm >= 9 required. Install: npm install -g pnpm"; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "ERROR: Docker required"; exit 1; }

echo "Prerequisites: OK"

# Copy env file if not present
if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example"
  echo "ACTION REQUIRED: Fill in .env with your secrets before running the API"
  bash infrastructure/scripts/generate-keys.sh
else
  echo ".env already exists — skipping"
fi

# Install dependencies
echo "Installing dependencies..."
pnpm install

# Start infrastructure
echo "Starting Docker services (PostgreSQL + Redis)..."
docker compose -f infrastructure/docker/docker-compose.yml up -d

# Wait for DB to be ready
echo "Waiting for database..."
until docker compose -f infrastructure/docker/docker-compose.yml exec -T db pg_isready -U fireos -d fireos; do
  sleep 2
done
echo "Database ready"

# Run Prisma migration
echo "Running database migrations..."
pnpm --filter @fireos/api db:generate
pnpm --filter @fireos/api db:migrate

# Seed the database
echo "Seeding database..."
pnpm --filter @fireos/api db:seed

echo ""
echo "=== Setup Complete ==="
echo "Start the dev servers: pnpm dev"
echo "API docs: http://localhost:3001/api/docs"
echo "Web app:  http://localhost:3000"
echo ""
echo "Dev credentials (see seed output above)"
