-- Personal Belongings Finder - Complete Database Schema Migration
-- Compatible with PostgreSQL 15+ and Supabase

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 2. User Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    avatar_url TEXT,
    preferred_language TEXT DEFAULT 'en',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Locations Table (Hierarchical Self-Referencing Tree)
CREATE TABLE IF NOT EXISTS public.locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.locations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    icon TEXT DEFAULT 'folder-outline',
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_locations_user_id ON public.locations(user_id);
CREATE INDEX IF NOT EXISTS idx_locations_parent_id ON public.locations(parent_id);

-- 4. Items Table
CREATE TABLE IF NOT EXISTS public.items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Other Belongings',
    description TEXT,
    is_archived BOOLEAN DEFAULT FALSE,
    search_vector TSVECTOR GENERATED ALWAYS AS (
        to_tsvector('english', coalesce(name, '') || ' ' || coalesce(category, '') || ' ' || coalesce(description, ''))
    ) STORED,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_user_id ON public.items(user_id);
CREATE INDEX IF NOT EXISTS idx_items_location_id ON public.items(location_id);
CREATE INDEX IF NOT EXISTS idx_items_search_vector ON public.items USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS idx_items_name_trgm ON public.items USING GIN(name gin_trgm_ops);

-- 5. Item Photos Table
CREATE TABLE IF NOT EXISTS public.item_photos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL,
    is_primary BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_item_photos_item_id ON public.item_photos(item_id);

-- 6. Item Tags Table
CREATE TABLE IF NOT EXISTS public.item_tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_item_tags_item_id ON public.item_tags(item_id);
CREATE INDEX IF NOT EXISTS idx_item_tags_tag ON public.item_tags(tag);

-- 7. Item Location History (Audit Trail)
CREATE TABLE IF NOT EXISTS public.item_location_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    from_location_path TEXT,
    to_location_path TEXT,
    notes TEXT,
    moved_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_item_history_item_id ON public.item_location_history(item_id);

-- 8. Recursive Function to calculate full location hierarchy path
CREATE OR REPLACE FUNCTION get_location_path(loc_id UUID)
RETURNS TEXT AS $$
WITH RECURSIVE location_hierarchy AS (
    SELECT id, parent_id, name, 1 as depth
    FROM public.locations
    WHERE id = loc_id
    UNION ALL
    SELECT p.id, p.parent_id, p.name, lh.depth + 1
    FROM public.locations p
    INNER JOIN location_hierarchy lh ON lh.parent_id = p.id
)
SELECT string_agg(name, ' → ' ORDER BY depth DESC)
FROM location_hierarchy;
$$ LANGUAGE sql STABLE;

-- 9. Row Level Security (RLS) Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_location_history ENABLE ROW LEVEL SECURITY;

-- Profiles Policy
DO $$ BEGIN
    CREATE POLICY "Users can manage own profile" ON public.profiles FOR ALL USING (auth.uid() = id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Locations Policy
DO $$ BEGIN
    CREATE POLICY "Users can manage own locations" ON public.locations FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Items Policy
DO $$ BEGIN
    CREATE POLICY "Users can manage own items" ON public.items FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Item Photos Policy
DO $$ BEGIN
    CREATE POLICY "Users can manage own item photos" ON public.item_photos FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Item Tags Policy
DO $$ BEGIN
    CREATE POLICY "Users can manage own item tags" ON public.item_tags FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Item History Policy
DO $$ BEGIN
    CREATE POLICY "Users can view own item history" ON public.item_location_history FOR ALL USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
