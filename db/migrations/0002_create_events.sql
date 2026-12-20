CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id),
    name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
    starts_at TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL CHECK (length(btrim(location)) > 0),
    capacity INTEGER NOT NULL CHECK (capacity >= 1),
    price_cents INTEGER NOT NULL CHECK (price_cents > 0),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS events_public_listing_idx ON events (starts_at, id) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS events_owner_idx ON events (owner_id, starts_at, id);
