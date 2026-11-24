import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Download, MessageCircle, Mic, Radio, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BrandLogo } from "@/components/brand-logo";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Vuga Rwanda — Messaging, calls and Reels" },
      {
        name: "description",
        content:
          "Vuga Rwanda brings private chats, groups, calls, Reels and stories together.",
      },
      { property: "og:title", content: "Vuga Rwanda — Messaging, calls and Reels" },
      {
        property: "og:description",
        content: "Vuga Rwanda brings private chats, groups, calls, Reels and stories together.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: MessageCircle, title: "Direct & group chats", copy: "Instant delivery, replies, edits, reactions and read receipts." },
  { icon: Mic, title: "Voice notes & media", copy: "Record straight from the composer, or drop images and files." },
  { icon: Radio, title: "Channels", copy: "Broadcast updates to everyone who joins your channel." },
  { icon: Users, title: "Stories", copy: "Share a moment that quietly disappears after 24 hours." },
];

function Landing() {
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/chat", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <BrandLogo compact />
        <div className="flex items-center gap-2">
          <Link
            to="/install"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download app</span>
            <span className="sm:hidden">Install</span>
          </Link>
          <Link
            to="/auth"
            className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        <section className="relative overflow-hidden py-16">
          <div className="brand-gradient absolute -top-24 right-0 h-80 w-80 rounded-full opacity-20 blur-3xl" />
          <h1 className="relative max-w-2xl font-display text-5xl leading-[1.05] font-semibold">
            Messaging that feels immediate, private and calm.
          </h1>
          <p className="relative mt-5 max-w-xl text-lg text-muted-foreground">
            Vuga Rwanda brings direct messages, groups, channels, voice notes and stories together — in real time, with a
            dark-first interface built for long conversations.
          </p>
          <div className="relative mt-8 flex flex-wrap gap-3">
            <Link
              to="/auth"
              className="inline-flex items-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Start messaging
            </Link>
            <Link
              to="/install"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-6 py-3 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-secondary"
            >
              <Download className="h-4 w-4" /> Download for computer
            </Link>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, copy }) => (
            <article key={title} className="surface-panel p-5">
              <Icon className="h-5 w-5 text-primary" />
              <h2 className="mt-3 font-display text-lg font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{copy}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
