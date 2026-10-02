import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/chat/")({
  head: () => ({ meta: [
    { title: "Chats — Senganeza Severain34+" },
    { name: "description", content: "Choose a conversation or start a new chat." },
    { property: "og:title", content: "Chats — Senganeza Severain34+" },
    { property: "og:description", content: "Choose a conversation or start a new chat." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: EmptyState,
});

function EmptyState() {
  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 px-6 text-center">
      <MessageCircle className="h-10 w-10 text-primary" />
      <h1 className="font-display text-xl font-semibold">Pick up where you left off</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Select a conversation, or start a new direct chat, group or channel from the sidebar.
      </p>
    </div>
  );
}
