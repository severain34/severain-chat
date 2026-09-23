CREATE TABLE public.calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  caller_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  callee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'voice' CHECK (kind IN ('voice','video')),
  status text NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing','accepted','declined','missed','ended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  ended_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.calls TO authenticated;
GRANT ALL ON public.calls TO service_role;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY calls_select ON public.calls FOR SELECT TO authenticated USING (caller_id = auth.uid() OR callee_id = auth.uid());
CREATE POLICY calls_insert ON public.calls FOR INSERT TO authenticated WITH CHECK (caller_id = auth.uid());
CREATE POLICY calls_update ON public.calls FOR UPDATE TO authenticated USING (caller_id = auth.uid() OR callee_id = auth.uid()) WITH CHECK (caller_id = auth.uid() OR callee_id = auth.uid());
CREATE INDEX calls_caller_idx ON public.calls(caller_id, created_at DESC);
CREATE INDEX calls_callee_idx ON public.calls(callee_id, created_at DESC);
ALTER PUBLICATION supabase_realtime ADD TABLE public.calls;

CREATE TABLE public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.communities TO authenticated;
GRANT ALL ON public.communities TO service_role;
ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.conversations ADD COLUMN community_id uuid REFERENCES public.communities(id) ON DELETE SET NULL;

CREATE POLICY communities_select ON public.communities FOR SELECT TO authenticated USING (
  created_by = auth.uid() OR EXISTS (
    SELECT 1 FROM public.conversations c WHERE c.community_id = communities.id AND public.is_member(c.id, auth.uid())
  )
);
CREATE POLICY communities_insert ON public.communities FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY communities_update ON public.communities FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

CREATE TABLE public.broadcast_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  recipient_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.broadcast_lists TO authenticated;
GRANT ALL ON public.broadcast_lists TO service_role;
ALTER TABLE public.broadcast_lists ENABLE ROW LEVEL SECURITY;
CREATE POLICY broadcast_lists_own ON public.broadcast_lists FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());