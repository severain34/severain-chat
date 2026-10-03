import { createFileRoute, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser, useMyProfile, useRealtimeConversation } from "@/lib/chat";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { CallProvider } from "@/lib/calls";
import { CallOverlay } from "@/components/chat/call-overlay";
import { notificationsSupported, useMessageNotifications } from "@/lib/notifications";
import { ReelsPanel } from "@/components/chat/reels-panel";
import { AiPanel, CallsPanel } from "@/components/chat/calls-panel";
import { SettingsPanel } from "@/components/chat/settings-panel";
import { AdminPanel } from "@/components/chat/admin-panel";
import type { CentralView } from "@/components/chat/chat-sidebar";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [
    { title: "Messages — Senganeza Severain34+" },
    { name: "description", content: "Private chats, Reels, calls, AI Ask, and account settings." },
    { property: "og:title", content: "Messages — Senganeza Severain34+" },
    { property: "og:description", content: "Private chats, Reels, calls, AI Ask, and account settings." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ChatLayout,
});

function ChatLayout() {
  const { userId } = useCurrentUser();
  const { data: profile, refetch: refetchProfile } = useMyProfile(userId);
  const [centralView, setCentralView] = useState<CentralView>(null);
  const queryClient = useQueryClient();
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
  const hasCentralView = centralView !== null;

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <CallProvider userId={userId}>
      <div className="flex h-screen overflow-hidden bg-background">
        <ChatSidebar
          userId={userId}
          centralView={centralView}
          onCentralView={setCentralView}
          className={`w-full shrink-0 md:flex md:w-[390px] ${hasConversation || hasCentralView ? "hidden md:flex" : "flex"}`}
        />
        <main className={`min-w-0 flex-1 ${hasConversation || hasCentralView ? "flex" : "hidden md:flex"}`}>
          {centralView === "reels" && <div className="h-full w-full overflow-y-auto"><ReelsPanel userId={userId} /></div>}
          {centralView === "calls" && <div className="h-full w-full overflow-y-auto"><CallsPanel userId={userId} /></div>}
          {centralView === "ai" && <div className="h-full w-full"><AiPanel /></div>}
          {centralView === "settings" && profile && <div className="h-full w-full overflow-y-auto"><SettingsPanel profile={profile} onProfileSaved={() => void refetchProfile()} onSignOut={() => void signOut()} /></div>}
          {centralView === "admin" && <div className="h-full w-full overflow-y-auto"><AdminPanel /></div>}
          {!centralView && <Outlet />}
        </main>
      </div>
      <CallOverlay userId={userId} />
    </CallProvider>
  );
}
