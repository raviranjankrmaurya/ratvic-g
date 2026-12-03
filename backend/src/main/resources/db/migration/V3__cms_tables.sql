CREATE TABLE website_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    seo_title VARCHAR(200) NOT NULL,
    seo_description VARCHAR(320) NOT NULL,
    hero_eyebrow VARCHAR(120),
    hero_headline VARCHAR(240) NOT NULL,
    hero_subheadline TEXT NOT NULL,
    sections_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    published BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(180) NOT NULL,
    summary VARCHAR(320) NOT NULL,
    category VARCHAR(80) NOT NULL,
    delivery_model VARCHAR(120) NOT NULL,
    architecture_notes TEXT NOT NULL,
    capabilities_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    governance_controls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    deliverables_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    image_path VARCHAR(255) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE solutions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(180) NOT NULL,
    summary VARCHAR(320) NOT NULL,
    domain VARCHAR(100) NOT NULL,
    architecture_overview TEXT NOT NULL,
    workflow_steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    controls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    integrations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    image_path VARCHAR(255) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE industries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(180) NOT NULL,
    summary VARCHAR(320) NOT NULL,
    operational_context TEXT NOT NULL,
    pain_points_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    automations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    compliance_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    image_path VARCHAR(255) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE case_studies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(140) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    classification_label VARCHAR(80) NOT NULL,
    industry_slug VARCHAR(120) NOT NULL,
    summary VARCHAR(320) NOT NULL,
    challenge TEXT NOT NULL,
    architecture TEXT NOT NULL,
    governance_notes TEXT NOT NULL,
    stack_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    outcomes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    image_path VARCHAR(255) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(160) NOT NULL UNIQUE,
    title VARCHAR(220) NOT NULL,
    category VARCHAR(80) NOT NULL,
    excerpt VARCHAR(320) NOT NULL,
    body_markdown TEXT NOT NULL,
    author_name VARCHAR(120) NOT NULL,
    author_role VARCHAR(120) NOT NULL,
    read_time_minutes INTEGER NOT NULL DEFAULT 6,
    published_date DATE NOT NULL,
    image_path VARCHAR(255) NOT NULL,
    published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE website_settings (
    setting_key VARCHAR(120) PRIMARY KEY,
    setting_value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
