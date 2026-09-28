import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { signInWithIdentifier, checkIdentifierAvailable } from "@/lib/auth.functions";
import { normalizePhone } from "@/lib/auth-shared";
import { PhoneInput } from "@/components/auth/phone-input";
import { LanguageSelect } from "@/components/chat/language-select";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s['next'] === "string" ? { next: s['next'] as string } : {},
  head: () => ({
    meta: [
      { title: "Sign in — Pulse Messenger" },
      { name: "description", content: "Sign in to Pulse with your username, email or phone number." },
      { property: "og:title", content: "Sign in — Pulse Messenger" },
      { property: "og:description", content: "Sign in to Pulse with your username, email or phone number." },
    ],
  }),
  component: AuthPage,
});

// Only same-origin relative paths are honoured as a post-login destination.
function safeNext(next: string): string | null {
  return next.startsWith("/") && !next.startsWith("//") ? next : null;
}

function AuthPage() {
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const target = safeNext(next ?? "");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("+250:RW");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentConfirmation, setSentConfirmation] = useState(false);
  const { t } = useI18n();
  const dialCode = phoneCode.split(":")[0] ?? "+250";
  const fullPhone = phone.trim() ? `${dialCode}${phone.replace(/\D/g, "")}` : "";

  useEffect(() => {
    const go = () => {
      if (target) window.location.href = target;
      else void navigate({ to: "/chat" });
    };
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) go();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) go();
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate, target]);


  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const taken = await checkIdentifierAvailable({
          data: { username: username.trim(), ...(fullPhone ? { phone: fullPhone } : {}) },
        });
        if (!taken.username) throw new Error("That username is already taken");
        if (!taken.phone) throw new Error("That phone number is already in use");

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              username: username.trim().toLowerCase(),
              display_name: displayName.trim() || username.trim(),
              phone: fullPhone ? normalizePhone(fullPhone) : null,
            },
          },
        });
        if (error) throw error;
        setSentConfirmation(true);
        toast.success("Check your inbox to confirm your account");
      } else {
        const result = await signInWithIdentifier({
          data: { identifier: identifier.trim(), password },
        });
        if (!result.ok) throw new Error(result.error);
        const { error } = await supabase.auth.setSession({
          access_token: result.access_token,
          refresh_token: result.refresh_token,
        });
        if (error) throw error;
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) {
      toast.error("Google sign-in failed");
      return;
    }
  }


  return (
    <main className="relative grid min-h-screen bg-background lg:grid-cols-2">
      <div className="absolute right-4 top-4 z-10"><LanguageSelect /></div>
      <section className="relative hidden overflow-hidden border-r border-border bg-surface p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="brand-gradient absolute -top-32 -left-24 h-96 w-96 rounded-full opacity-20 blur-3xl" />
        <div className="relative flex items-center gap-2 font-display text-xl font-semibold">
          <MessageCircle className="h-6 w-6 text-primary" />
          Pulse
        </div>
        <div className="relative max-w-md space-y-4">
          <h1 className="font-display text-4xl leading-tight font-semibold">
            Conversations that move at the speed of your team.
          </h1>
          <p className="text-muted-foreground">
            Real-time direct messages, groups and channels. Voice notes, media, stories and reactions — all in one
            calm, dark-first workspace.
          </p>
        </div>
        <p className="relative text-xs text-muted-foreground">Encrypted transport · Presence · Read receipts</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold">
              {mode === "signin" ? t("welcome") : t("create")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {mode === "signin"
                ? t("signInHint")
                : t("signUpHint")}
            </p>
          </div>

          {sentConfirmation ? (
            <div className="rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">
              We sent a confirmation link to <span className="text-foreground">{email}</span>. Confirm it, then sign
              in.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "signup" ? (
                <>
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    minLength={3}
                    maxLength={24}
                    pattern="[a-zA-Z0-9_]+"
                    placeholder="username"
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={60}
                    placeholder="Display name"
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                  <PhoneInput code={phoneCode} onCode={setPhoneCode} number={phone} onNumber={setPhone} placeholder={t("phoneOptional")} />
                </>
              ) : (
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  autoComplete="username"
                  placeholder="Username, email or phone"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
              )}
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder="Password"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
              />

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {mode === "signin" ? t("signIn") : t("createAccount")}
              </button>
            </form>
          )}

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>

          <button
            type="button"
            onClick={() => void handleGoogle()}
            className="w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
          >
            {t("google")}
          </button>

          <p className="text-center text-sm text-muted-foreground">
            {mode === "signin" ? "New to Pulse?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setSentConfirmation(false);
              }}
              className="font-medium text-primary"
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
