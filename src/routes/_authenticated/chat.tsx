import { createFileRoute, Outlet, useNavigate, useParams, useSearch } from "@tanstack/react-router";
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
import { ActivityPanel } from "@/components/chat/activity-panel";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useSocialRealtime } from "@/lib/social";
import type { CentralView } from "@/components/chat/chat-sidebar";

export const Route = createFileRoute("/_authenticated/chat")({
  validateSearch: (search: Record<string, unknown>): { reel?: string } => typeof search["reel"] === "string" && /^[0-9a-f-]{36}$/i.test(search["reel"]) ? { reel: search["reel"] } : {},
  head: () => ({ meta: [
    { title: "Messages — Vuga Rwanda" },
    { name: "description", content: "Private chats, Reels, calls, AI Ask, and account settings." },
    { property: "og:title", content: "Messages — Vuga Rwanda" },
    { property: "og:description", content: "Private chats, Reels, calls, AI Ask, and account settings." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ChatLayout,
});

function ChatLayout() {
  const { userId } = useCurrentUser();
  const { data: profile, refetch: refetchProfile } = useMyProfile(userId);
  const search = useSearch({ from: "/_authenticated/chat" });
  const [selectedReel, setSelectedReel] = useState<string | undefined>(search.reel);
  const [centralView, setCentralView] = useState<CentralView>(search.reel ? "reels" : null);
  useEffect(() => { if (search.reel) { setSelectedReel(search.reel); setCentralView("reels"); } }, [search.reel]);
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
      <SocialSubscription userId={userId} />
      <div className="flex h-screen overflow-hidden bg-background">
        <ChatSidebar
          userId={userId}
          centralView={centralView}
          onCentralView={(view) => { setSelectedReel(undefined); setCentralView(view); }}
          className={`w-full shrink-0 md:flex md:w-[390px] ${hasConversation || hasCentralView ? "hidden md:flex" : "flex"}`}
        />
        <main className={`min-w-0 flex-1 flex-col ${hasConversation || hasCentralView ? "flex" : "hidden md:flex"}`}>
          {hasCentralView && <div className="border-b border-border px-3 py-2 md:hidden"><Button variant="ghost" size="icon" aria-label="Back to chats" onClick={() => setCentralView(null)}><ArrowLeft /></Button></div>}
          {centralView === "activity" && <div className="min-h-0 w-full flex-1 overflow-y-auto"><ActivityPanel userId={userId} onOpenReel={(id) => { setSelectedReel(id); setCentralView("reels"); }} /></div>}
          {centralView === "reels" && <div className="min-h-0 w-full flex-1 overflow-y-auto"><ReelsPanel userId={userId} {...(selectedReel ? { initialReelId: selectedReel } : {})} /></div>}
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

function SocialSubscription({ userId }: { userId: string }) { useSocialRealtime(userId); return null; }
