CREATE TABLE IF NOT EXISTS tickets (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id),
    participant_id TEXT REFERENCES users(id),
    buyer_email TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('web', 'partner')),
    code TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
    price_cents INTEGER NOT NULL CHECK (price_cents > 0),
    checked_in BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tickets_event_occupancy_idx ON tickets (event_id, status);
CREATE INDEX IF NOT EXISTS tickets_participant_idx ON tickets (participant_id, created_at DESC) WHERE participant_id IS NOT NULL;
