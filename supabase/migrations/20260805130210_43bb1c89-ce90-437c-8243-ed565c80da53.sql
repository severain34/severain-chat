-- 1. message kinds -> text with check (adds video, sticker, gif)
ALTER TABLE public.messages ALTER COLUMN kind DROP DEFAULT;
ALTER TABLE public.messages ALTER COLUMN kind TYPE text USING kind::text;
ALTER TABLE public.messages ALTER COLUMN kind SET DEFAULT 'text';
ALTER TABLE public.messages ADD CONSTRAINT messages_kind_check
  CHECK (kind IN ('text','image','file','voice','video','sticker','gif'));

-- 2. message extras
ALTER TABLE public.messages
  ADD COLUMN pinned_at timestamptz,
  ADD COLUMN pinned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN expires_at timestamptz;

-- 3. per-member chat prefs
ALTER TABLE public.conversation_members
  ADD COLUMN pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN muted_until timestamptz;

-- 4. conversation-level disappearing timer
ALTER TABLE public.conversations
  ADD COLUMN disappearing_seconds integer NOT NULL DEFAULT 0;

-- 5. profile privacy
ALTER TABLE public.profiles
  ADD COLUMN show_last_seen boolean NOT NULL DEFAULT true,
  ADD COLUMN show_read_receipts boolean NOT NULL DEFAULT true;

-- 6. saved (starred) messages
CREATE TABLE public.saved_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, message_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_messages TO authenticated;
GRANT ALL ON public.saved_messages TO service_role;
ALTER TABLE public.saved_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY saved_messages_own ON public.saved_messages FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 7. blocked users
CREATE TABLE public.blocked_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, blocked_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.blocked_users TO authenticated;
GRANT ALL ON public.blocked_users TO service_role;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY blocked_users_own ON public.blocked_users FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 8. follows (people and channels)
CREATE TABLE public.follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  followed_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (follower_id, followed_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.follows TO authenticated;
GRANT ALL ON public.follows TO service_role;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY follows_select ON public.follows FOR SELECT TO authenticated USING (true);
CREATE POLICY follows_insert_own ON public.follows FOR INSERT TO authenticated
  WITH CHECK (follower_id = auth.uid());
CREATE POLICY follows_delete_own ON public.follows FOR DELETE TO authenticated
  USING (follower_id = auth.uid());

-- 9. story reactions
CREATE TABLE public.story_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (story_id, user_id, emoji)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.story_reactions TO authenticated;
GRANT ALL ON public.story_reactions TO service_role;
ALTER TABLE public.story_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY story_reactions_select ON public.story_reactions FOR SELECT TO authenticated USING (true);
CREATE POLICY story_reactions_insert_own ON public.story_reactions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY story_reactions_delete_own ON public.story_reactions FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 10. message views (channel post view counts)
CREATE TABLE public.message_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, viewer_id)
);
GRANT SELECT, INSERT ON public.message_views TO authenticated;
GRANT ALL ON public.message_views TO service_role;
ALTER TABLE public.message_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY message_views_select ON public.message_views FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_views.message_id AND public.is_member(m.conversation_id, auth.uid())));
CREATE POLICY message_views_insert_own ON public.message_views FOR INSERT TO authenticated
  WITH CHECK (viewer_id = auth.uid() AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_views.message_id AND public.is_member(m.conversation_id, auth.uid())));

CREATE INDEX idx_saved_messages_user ON public.saved_messages(user_id);
CREATE INDEX idx_follows_followed ON public.follows(followed_id);
CREATE INDEX idx_message_views_message ON public.message_views(message_id);
CREATE INDEX idx_messages_pinned ON public.messages(conversation_id) WHERE pinned_at IS NOT NULL;