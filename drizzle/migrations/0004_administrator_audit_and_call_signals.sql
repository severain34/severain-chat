CREATE TABLE public.admin_audit_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL, action text NOT NULL, target_table text NOT NULL, target_id text, outcome text NOT NULL DEFAULT 'requested', created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_audit_logs TO authenticated;
GRANT ALL ON public.admin_audit_logs TO service_role;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_audit_read ON public.admin_audit_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX admin_audit_created_idx ON public.admin_audit_logs(created_at DESC);
CREATE TABLE public.call_signals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), call_id uuid NOT NULL REFERENCES public.calls(id) ON DELETE CASCADE, sender_id uuid NOT NULL REFERENCES public.profiles(id), payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.call_signals TO authenticated;
GRANT ALL ON public.call_signals TO service_role;
ALTER TABLE public.call_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY call_signals_read ON public.call_signals FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.calls c WHERE c.id = call_id AND auth.uid() IN (c.caller_id, c.callee_id)));
CREATE POLICY call_signals_send ON public.call_signals FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid() AND jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 20000 AND EXISTS (SELECT 1 FROM public.calls c WHERE c.id = call_id AND auth.uid() IN (c.caller_id, c.callee_id) AND c.status IN ('ringing', 'accepted')));
CREATE INDEX call_signals_poll_idx ON public.call_signals(call_id, created_at);
CREATE OR REPLACE FUNCTION public.validate_call_participants() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
 IF NEW.caller_id = NEW.callee_id OR NEW.kind NOT IN ('voice','video') THEN RAISE EXCEPTION 'Invalid call'; END IF;
 IF EXISTS(SELECT 1 FROM public.blocked_users WHERE (user_id = NEW.caller_id AND blocked_id = NEW.callee_id) OR (user_id = NEW.callee_id AND blocked_id = NEW.caller_id)) THEN RAISE EXCEPTION 'This call is unavailable'; END IF;
 IF NEW.conversation_id IS NOT NULL AND (NOT public.is_member(NEW.conversation_id,NEW.caller_id) OR NOT public.is_member(NEW.conversation_id,NEW.callee_id)) THEN RAISE EXCEPTION 'Invalid call participants'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER validate_call_participants BEFORE INSERT ON public.calls FOR EACH ROW EXECUTE FUNCTION public.validate_call_participants();
REVOKE ALL ON FUNCTION public.validate_call_participants() FROM PUBLIC, anon, authenticated;