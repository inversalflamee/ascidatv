CREATE UNIQUE INDEX IF NOT EXISTS watch_progress_episode_identity_uidx
ON public.watch_progress (user_id, media_id, media_type, season, episode);
-- hi hi hi hi hi hi hi hi hi hi, i cant fix this problem