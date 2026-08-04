import { createFileRoute, Outlet, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser, useRealtimeConversation } from "@/lib/chat";
import { ChatSidebar } from "@/components/chat/chat-sidebar";

export const Route = createFileRoute("/_authenticated/chat")({
  component: ChatLayout,
});

function ChatLayout() {
  const { userId } = useCurrentUser();
  const params = useParams({ strict: false }) as { conversationId?: string };
  useRealtimeConversation(params.conversationId ?? null, userId);

  useEffect(() => {
    if (!userId) return;
    const ping = () => {
      void supabase.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", userId);
    };
    ping();
    const timer = window.setInterval(ping, 60_000);
    return () => window.clearInterval(timer);
  }, [userId]);

  if (!userId) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }

  const hasConversation = !!params.conversationId;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <ChatSidebar
        userId={userId}
        className={`w-full shrink-0 md:flex md:w-[340px] ${hasConversation ? "hidden md:flex" : "flex"}`}
      />
      <main className={`min-w-0 flex-1 ${hasConversation ? "flex" : "hidden md:flex"}`}>
        <Outlet />
      </main>
    </div>
  );
}
