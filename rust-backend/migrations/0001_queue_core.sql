CREATE TABLE IF NOT EXISTS branches (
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

CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    code VARCHAR(8) NOT NULL,
    name VARCHAR(120) NOT NULL,
    avg_duration_minutes INTEGER NOT NULL DEFAULT 10 CHECK (avg_duration_minutes > 0),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, code)
);

CREATE TABLE IF NOT EXISTS counters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    name VARCHAR(80) NOT NULL,
    service_id UUID REFERENCES services(id) ON DELETE SET NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, name)
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID REFERENCES branches(id) ON DELETE RESTRICT,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(16) NOT NULL CHECK (role IN ('superadmin', 'admin', 'staff')),
    counter_id UUID REFERENCES counters(id) ON DELETE SET NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    password_change_count INTEGER NOT NULL DEFAULT 0,
    login_failed_attempts INTEGER NOT NULL DEFAULT 0,
    login_locked_until TIMESTAMPTZ,
    login_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    ticket_date DATE NOT NULL,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
    queue_number INTEGER NOT NULL CHECK (queue_number > 0),
    ticket_code VARCHAR(24) NOT NULL,
    customer_name VARCHAR(120),
    phone VARCHAR(32),
    token VARCHAR(80) NOT NULL UNIQUE,
    status VARCHAR(16) NOT NULL DEFAULT 'waiting'
        CHECK (status IN ('waiting', 'called', 'serving', 'completed', 'skipped', 'cancelled')),
    counter_id UUID REFERENCES counters(id) ON DELETE SET NULL,
    served_by UUID,
    call_count INTEGER NOT NULL DEFAULT 0 CHECK (call_count >= 0),
    queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    called_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    xrf_reference VARCHAR(160),
    xrf_result TEXT,
    transaction_outcome VARCHAR(32),
    satisfaction_rating INTEGER CHECK (satisfaction_rating IS NULL OR satisfaction_rating BETWEEN 1 AND 5),
    satisfaction_comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, ticket_date, service_id, queue_number),
    UNIQUE (branch_id, ticket_date, ticket_code)
);

CREATE INDEX IF NOT EXISTS ix_rust_tickets_queue
    ON tickets (branch_id, ticket_date, service_id, status, queue_number);
CREATE INDEX IF NOT EXISTS ix_rust_tickets_token ON tickets (token);
CREATE UNIQUE INDEX IF NOT EXISTS uq_rust_tickets_active_counter
    ON tickets (counter_id)
    WHERE status IN ('called', 'serving') AND counter_id IS NOT NULL;
