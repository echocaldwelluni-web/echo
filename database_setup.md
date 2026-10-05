CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    call_id UUID REFERENCES calls(id),
    session_id UUID REFERENCES sessions(id),

    stripe_payment_intent_id TEXT,
    stripe_charge_id TEXT,
    stripe_invoice_id TEXT,
    stripe_customer_id TEXT,
    stripe_refund_id TEXT,

    amount NUMERIC,
    currency TEXT,

    status TEXT,
    payment_method TEXT,
    transaction_type TEXT,

    description TEXT,

    receipt_url TEXT,

    metadata JSONB,

    processed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE calls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    session_id UUID REFERENCES sessions(id),

    contact_name TEXT,
    phone_number TEXT,
    country_code TEXT,

    recall_call_id TEXT,

    status TEXT,
    direction TEXT,

    duration_seconds INTEGER,
    cost NUMERIC,
    currency TEXT,

    assistant_id TEXT,
    voice TEXT,
    language TEXT,

    started_at TIMESTAMPTZ,
    answered_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,

    requested_tries INTEGER,
    retry_count INTEGER,
    last_retry_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,

    session_name TEXT NOT NULL,
    status TEXT DEFAULT 'active',

    scraped_maps JSONB DEFAULT '{}'::jsonb,
    website_data JSONB DEFAULT '{}'::jsonb,
    website_summaries JSONB DEFAULT '{}'::jsonb,
    chat_history JSONB DEFAULT '[]'::jsonb,
    context JSONB DEFAULT '{}'::jsonb,
    preferences JSONB DEFAULT '{}'::jsonb,
    scripts JSONB DEFAULT '{}'::jsonb,

    last_scraped_at TIMESTAMPTZ,
    crawl_timestamp TIMESTAMPTZ,
    scrape_time INTERVAL,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_sessions_client_id ON sessions(client_id);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_sessions_created_at ON sessions(created_at);

-- =========================
-- CLIENTS TABLE
-- =========================
CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    address TEXT,
    city TEXT,
    state TEXT,
    zip_c ode TEXT,
    country TEXT,
    date_of_birth DATE,
    phone_number TEXT,
    bucket_name TEXT UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =========================
-- ADMINS TABLE
-- =========================
CREATE TABLE admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    address TEXT,
    city TEXT,
    state TEXT,
    zip_code TEXT,
    country TEXT,
    date_of_birth DATE,
    phone_number TEXT,
    bucket_name TEXT UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =========================
-- USERS TABLE
-- =========================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    email TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    phone_number TEXT,

    role TEXT NOT NULL CHECK (role IN ('client', 'admin')),

    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,

    google_id TEXT UNIQUE,
    auth_provider TEXT DEFAULT 'email',
    profile_picture_url TEXT,

    email_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,

    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (
        (role = 'client' AND client_id IS NOT NULL AND admin_id IS NULL)
        OR
        (role = 'admin' AND admin_id IS NOT NULL AND client_id IS NULL)
    )
);

-- =========================
-- INDEXES
-- =========================
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_client_id ON users(client_id);
CREATE INDEX idx_users_admin_id ON users(admin_id);
CREATE INDEX idx_clients_bucket_name ON clients(bucket_name);
CREATE INDEX idx_admins_bucket_name ON admins(bucket_name);

