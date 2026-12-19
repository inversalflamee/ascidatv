BEGIN;

CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username text NOT NULL,
    username_lower text NOT NULL UNIQUE,
    avatar_url text,
    role text NOT NULL DEFAULT 'user',
    settings jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT profiles_username_format
        CHECK (username ~ '^[A-Za-z0-9_.-]{3,24}$'),
    CONSTRAINT profiles_username_lower_check
        CHECK (username_lower = lower(username))
);

CREATE TABLE IF NOT EXISTS public.favorites (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    media_id text NOT NULL,
    media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
    title text,
    poster_path text,
    date_added timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT favorites_user_media_unique UNIQUE (user_id, media_id, media_type)
);

CREATE TABLE IF NOT EXISTS public.watch_later (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    media_id text NOT NULL,
    media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
    title text,
    poster_path text,
    date_added timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT watch_later_user_media_unique UNIQUE (user_id, media_id, media_type)
);

CREATE TABLE IF NOT EXISTS public.watch_progress (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    media_id text NOT NULL,
    media_type text NOT NULL CHECK (media_type IN ('movie', 'tv')),
    title text,
    poster_path text,
    season integer,
    episode integer,
    progress_seconds double precision NOT NULL DEFAULT 0 CHECK (progress_seconds >= 0),
    duration_seconds double precision NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    last_updated timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT watch_progress_episode_pair_check
        CHECK (
            (season IS NULL AND episode IS NULL)
            OR (season IS NOT NULL AND episode IS NOT NULL AND season >= 0 AND episode > 0)
        )
);

CREATE UNIQUE INDEX IF NOT EXISTS watch_progress_episode_identity_uidx
    ON public.watch_progress (user_id, media_id, media_type, season, episode);

CREATE INDEX IF NOT EXISTS favorites_user_date_added_idx
    ON public.favorites (user_id, date_added DESC);

CREATE INDEX IF NOT EXISTS watch_later_user_date_added_idx
    ON public.watch_later (user_id, date_added DESC);

CREATE INDEX IF NOT EXISTS watch_progress_user_last_updated_idx
    ON public.watch_progress (user_id, last_updated DESC);

CREATE OR REPLACE FUNCTION public.is_username_available(check_username text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
    SELECT check_username IS NOT NULL
        AND check_username = lower(check_username)
        AND check_username ~ '^[a-z0-9_.-]{3,24}$'
        AND NOT EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE username_lower = check_username
        );
$function$;

REVOKE ALL ON FUNCTION public.is_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_later ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_self ON public.profiles;
CREATE POLICY profiles_select_self ON public.profiles
    FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_insert_self ON public.profiles;
CREATE POLICY profiles_insert_self ON public.profiles
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self ON public.profiles
    FOR UPDATE TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS favorites_owner_access ON public.favorites;
CREATE POLICY favorites_owner_access ON public.favorites
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS watch_later_owner_access ON public.watch_later;
CREATE POLICY watch_later_owner_access ON public.watch_later
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS watch_progress_owner_access ON public.watch_progress;
CREATE POLICY watch_progress_owner_access ON public.watch_progress
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
REVOKE ALL ON public.profiles, public.favorites, public.watch_later, public.watch_progress FROM anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (id, username, username_lower, avatar_url, settings) ON public.profiles TO authenticated;
GRANT UPDATE (username, username_lower, avatar_url, settings) ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.favorites, public.watch_later, public.watch_progress TO authenticated;
GRANT ALL ON public.profiles, public.favorites, public.watch_later, public.watch_progress TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
