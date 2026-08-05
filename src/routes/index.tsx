import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { MessageCircle, Mic, Radio, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Pulse — Real-time messaging for teams and friends" },
      {
        name: "description",
        content:
          "Pulse is a real-time messenger with direct chats, groups, channels, voice notes, media sharing and 24-hour stories.",
      },
      { property: "og:title", content: "Pulse — Real-time messaging for teams and friends" },
      {
        property: "og:description",
        content: "Pulse is a real-time messenger with direct chats, groups, channels, voice notes, media sharing and 24-hour stories.",
      },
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
        <span className="flex items-center gap-2 font-display text-lg font-semibold">
          <MessageCircle className="h-5 w-5 text-primary" /> Pulse
        </span>
        <Link
          to="/auth"
          className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Sign in
        </Link>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        <section className="relative overflow-hidden py-16">
          <div className="brand-gradient absolute -top-24 right-0 h-80 w-80 rounded-full opacity-20 blur-3xl" />
          <h1 className="relative max-w-2xl font-display text-5xl leading-[1.05] font-semibold">
            Messaging that feels immediate, private and calm.
          </h1>
          <p className="relative mt-5 max-w-xl text-lg text-muted-foreground">
            Pulse brings direct messages, groups, channels, voice notes and stories together — in real time, with a
            dark-first interface built for long conversations.
          </p>
          <Link
            to="/auth"
            className="relative mt-8 inline-flex rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
          >
            Start messaging
          </Link>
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
