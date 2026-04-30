-- FireOS database initialization
-- This runs once on first container startup.

-- Enable UUID extension (used for all primary keys)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pgcrypto (used for column-level encryption functions)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enable full-text search (used for voice log transcript search)
-- This is built-in to PostgreSQL, just ensuring it's accessible
-- tsvector and tsquery are available by default.
