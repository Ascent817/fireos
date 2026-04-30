#!/usr/bin/env bash
# Generates cryptographically secure keys for local development.
# NEVER use these for production — generate fresh keys in a secure environment.

set -euo pipefail

echo "=== Generating dev secrets ==="

JWT_SECRET=$(openssl rand -hex 32)
JWT_REFRESH_SECRET=$(openssl rand -hex 32)
ENCRYPTION_KEY=$(openssl rand -hex 32)

# Update the .env file with generated values
if [[ "$OSTYPE" == "darwin"* ]]; then
  # macOS sed
  sed -i '' "s|REPLACE_WITH_STRONG_SECRET_MIN_32_CHARS|${JWT_SECRET}|g" .env
  sed -i '' "s|REPLACE_WITH_DIFFERENT_STRONG_SECRET|${JWT_REFRESH_SECRET}|g" .env
  sed -i '' "s|REPLACE_WITH_64_HEX_CHARS_0000000000000000000000000000000000000000|${ENCRYPTION_KEY}|g" .env
else
  # Linux sed
  sed -i "s|REPLACE_WITH_STRONG_SECRET_MIN_32_CHARS|${JWT_SECRET}|g" .env
  sed -i "s|REPLACE_WITH_DIFFERENT_STRONG_SECRET|${JWT_REFRESH_SECRET}|g" .env
  sed -i "s|REPLACE_WITH_64_HEX_CHARS_0000000000000000000000000000000000000000|${ENCRYPTION_KEY}|g" .env
fi

echo "JWT_SECRET         -> generated (64 hex chars)"
echo "JWT_REFRESH_SECRET -> generated (64 hex chars)"
echo "ENCRYPTION_KEY     -> generated (64 hex chars)"
echo ""
echo "Keys written to .env (dev only — rotate for staging/production)"
