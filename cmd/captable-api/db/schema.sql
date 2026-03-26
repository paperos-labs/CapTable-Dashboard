-- Cap Table Dashboard Schema

CREATE TABLE IF NOT EXISTS workspaces (
    id                   TEXT PRIMARY KEY,
    name                 TEXT NOT NULL,
    paperos_workspace_id TEXT NOT NULL DEFAULT '',
    total_authorized     BIGINT NOT NULL DEFAULT 10000000,
    notes                TEXT NOT NULL DEFAULT '',
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS share_classes (
    id               TEXT PRIMARY KEY,
    workspace_id     TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name             TEXT NOT NULL,
    class_type       TEXT NOT NULL DEFAULT 'common',
    authorized       BIGINT NOT NULL DEFAULT 0,
    liquidation_pref NUMERIC(5,2) NOT NULL DEFAULT 1.0,
    seniority        INT NOT NULL DEFAULT 0,
    notes            TEXT NOT NULL DEFAULT '',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rounds (
    id              TEXT PRIMARY KEY,
    workspace_id    TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    round_type      TEXT NOT NULL DEFAULT 'priced',
    close_date      DATE,
    pre_money_val   NUMERIC(18,2),
    post_money_val  NUMERIC(18,2),
    price_per_share NUMERIC(18,6),
    notes           TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stakeholders (
    id               TEXT PRIMARY KEY,
    workspace_id     TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name             TEXT NOT NULL,
    email            TEXT NOT NULL DEFAULT '',
    stakeholder_type TEXT NOT NULL DEFAULT 'individual',
    group_name       TEXT NOT NULL DEFAULT '',
    notes            TEXT NOT NULL DEFAULT '',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS holdings (
    id             TEXT PRIMARY KEY,
    workspace_id   TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    stakeholder_id TEXT NOT NULL REFERENCES stakeholders(id) ON DELETE CASCADE,
    share_class_id TEXT NOT NULL REFERENCES share_classes(id) ON DELETE CASCADE,
    round_id       TEXT REFERENCES rounds(id) ON DELETE SET NULL,
    shares         BIGINT NOT NULL DEFAULT 0,
    price_paid     NUMERIC(18,6),
    grant_date     DATE,
    vesting_months INT,
    cliff_months   INT,
    notes          TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
