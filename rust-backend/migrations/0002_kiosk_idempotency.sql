CREATE TABLE IF NOT EXISTS kiosk_idempotency (
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    idempotency_key VARCHAR(128) NOT NULL,
    receipt JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (branch_id, idempotency_key)
);
