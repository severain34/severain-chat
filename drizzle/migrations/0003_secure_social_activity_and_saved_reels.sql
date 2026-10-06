CREATE TABLE public.activity_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('like','comment','follow')),
 reel_id uuid REFERENCES public.reels(id) ON DELETE CASCADE,
 source_id uuid NOT NULL,
 read_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (recipient_id, actor_id, kind, source_id)
);
GRANT SELECT ON public.activity_notifications TO authenticated;
GRANT UPDATE (read_at) ON public.activity_notifications TO authenticated;
GRANT ALL ON public.activity_notifications TO service_role;
ALTER TABLE public.activity_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_read_own ON public.activity_notifications FOR SELECT TO authenticated USING (recipient_id = auth.uid());
CREATE POLICY activity_confirm_own ON public.activity_notifications FOR UPDATE TO authenticated USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());
CREATE INDEX activity_recipient_created_idx ON public.activity_notifications(recipient_id, created_at DESC);
CREATE TABLE public.saved_reels (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id, reel_id)
);
GRANT SELECT, INSERT, DELETE ON public.saved_reels TO authenticated;
GRANT ALL ON public.saved_reels TO service_role;
ALTER TABLE public.saved_reels ENABLE ROW LEVEL SECURITY;
CREATE POLICY saved_reels_read ON public.saved_reels FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY saved_reels_insert ON public.saved_reels FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY saved_reels_delete ON public.saved_reels FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE INDEX IF NOT EXISTS reels_created_feed_idx ON public.reels(created_at DESC, id);
CREATE INDEX IF NOT EXISTS reels_author_feed_idx ON public.reels(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS follows_followed_idx ON public.follows(followed_id);
CREATE INDEX IF NOT EXISTS follows_follower_idx ON public.follows(follower_id);
CREATE INDEX IF NOT EXISTS reel_comments_feed_idx ON public.reel_comments(reel_id, created_at);
CREATE OR REPLACE FUNCTION public.grant_owner_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN RETURN NEW; END $$;
COMMENT ON FUNCTION public.grant_owner_admin() IS 'Deprecated: usernames never confer administrative privileges; existing explicit roles are preserved.';
CREATE OR REPLACE FUNCTION public.create_social_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE recipient uuid; actor uuid; activity_kind text; target_reel uuid; source uuid;
BEGIN
 IF TG_TABLE_NAME = 'follows' THEN
  recipient := NEW.followed_id; actor := NEW.follower_id; activity_kind := 'follow'; source := NEW.id;
 ELSE
  SELECT author_id INTO recipient FROM public.reels WHERE id = NEW.reel_id;
  actor := NEW.user_id; target_reel := NEW.reel_id;
  IF TG_TABLE_NAME = 'reel_likes' THEN activity_kind := 'like'; source := NEW.reel_id;
  ELSE activity_kind := 'comment'; source := NEW.id; END IF;
 END IF;
 IF recipient IS NOT NULL AND recipient <> actor AND NOT EXISTS (SELECT 1 FROM public.blocked_users WHERE (user_id = recipient AND blocked_id = actor) OR (user_id = actor AND blocked_id = recipient)) THEN
  INSERT INTO public.activity_notifications(recipient_id, actor_id, kind, reel_id, source_id) VALUES(recipient, actor, activity_kind, target_reel, source) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER social_follow_activity AFTER INSERT ON public.follows FOR EACH ROW EXECUTE FUNCTION public.create_social_activity();
CREATE TRIGGER social_like_activity AFTER INSERT ON public.reel_likes FOR EACH ROW EXECUTE FUNCTION public.create_social_activity();
CREATE TRIGGER social_comment_activity AFTER INSERT ON public.reel_comments FOR EACH ROW EXECUTE FUNCTION public.create_social_activity();
CREATE OR REPLACE FUNCTION public.validate_social_write() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor uuid; target uuid;
BEGIN
 IF TG_TABLE_NAME = 'follows' THEN
  actor := NEW.follower_id; target := NEW.followed_id;
  IF actor = target THEN RAISE EXCEPTION 'You cannot follow yourself'; END IF;
 ELSIF TG_TABLE_NAME = 'reels' THEN
  actor := NEW.author_id;
  IF NEW.media_kind NOT IN ('image','video') OR NEW.media_path NOT LIKE actor::text || '/%' OR length(COALESCE(NEW.caption,'')) > 500 THEN RAISE EXCEPTION 'Invalid reel'; END IF;
  IF (SELECT count(*) FROM public.reels WHERE author_id = actor AND created_at > now() - interval '1 minute') >= 5 THEN RAISE EXCEPTION 'Please wait before posting again'; END IF;
 ELSE
  actor := NEW.user_id;
  SELECT author_id INTO target FROM public.reels WHERE id = NEW.reel_id;
  IF TG_TABLE_NAME = 'reel_comments' THEN
   NEW.body := btrim(NEW.body);
   IF length(NEW.body) < 1 OR length(NEW.body) > 1000 THEN RAISE EXCEPTION 'Comment must contain 1 to 1000 characters'; END IF;
   IF (SELECT count(*) FROM public.reel_comments WHERE user_id = actor AND created_at > now() - interval '1 minute') >= 15 THEN RAISE EXCEPTION 'Please wait before commenting again'; END IF;
  END IF;
 END IF;
 IF target IS NOT NULL AND EXISTS (SELECT 1 FROM public.blocked_users WHERE (user_id = actor AND blocked_id = target) OR (user_id = target AND blocked_id = actor)) THEN RAISE EXCEPTION 'This interaction is unavailable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_social_follow BEFORE INSERT ON public.follows FOR EACH ROW EXECUTE FUNCTION public.validate_social_write();
CREATE TRIGGER validate_social_like BEFORE INSERT ON public.reel_likes FOR EACH ROW EXECUTE FUNCTION public.validate_social_write();
CREATE TRIGGER validate_social_comment BEFORE INSERT ON public.reel_comments FOR EACH ROW EXECUTE FUNCTION public.validate_social_write();
CREATE TRIGGER validate_social_reel BEFORE INSERT ON public.reels FOR EACH ROW EXECUTE FUNCTION public.validate_social_write();
REVOKE ALL ON FUNCTION public.create_social_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_social_write() FROM PUBLIC, anon, authenticated;