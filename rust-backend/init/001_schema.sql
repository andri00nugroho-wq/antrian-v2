CREATE TABLE branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(24) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    gold_karat_region VARCHAR(80) NOT NULL DEFAULT 'jawa',
    gold_buyback_region VARCHAR(80) NOT NULL DEFAULT 'jawa',
    region VARCHAR(32) NOT NULL DEFAULT 'jawa',
    province VARCHAR(80) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
