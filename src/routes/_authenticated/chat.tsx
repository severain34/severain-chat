import { createFileRoute, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser, useRealtimeConversation } from "@/lib/chat";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { CallProvider } from "@/lib/calls";
import { CallOverlay } from "@/components/chat/call-overlay";
import { notificationsSupported, useMessageNotifications } from "@/lib/notifications";

export const Route = createFileRoute("/_authenticated/chat")({
  component: ChatLayout,
});

function ChatLayout() {
  const { userId } = useCurrentUser();
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { conversationId?: string };
  useRealtimeConversation(params.conversationId ?? null, userId);
  useMessageNotifications(userId, params.conversationId ?? null, (id) =>
    void navigate({ to: "/chat/$conversationId", params: { conversationId: id } }),
  );

  useEffect(() => {
    if (notificationsSupported() && Notification.permission === "default") {
      const ask = () => void Notification.requestPermission();
      window.addEventListener("click", ask, { once: true });
      return () => window.removeEventListener("click", ask);
    }
    return undefined;
  }, []);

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
    <CallProvider userId={userId}>
      <div className="flex h-screen overflow-hidden bg-background">
        <ChatSidebar
          userId={userId}
          className={`w-full shrink-0 md:flex md:w-[390px] ${hasConversation ? "hidden md:flex" : "flex"}`}
        />
        <main className={`min-w-0 flex-1 ${hasConversation ? "flex" : "hidden md:flex"}`}>
          <Outlet />
        </main>
      </div>
      <CallOverlay userId={userId} />
    </CallProvider>
  );
}
