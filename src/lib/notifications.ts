import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Message } from "@/lib/chat";

function ding() {
  if (window.localStorage.getItem("senganeza-notification-sound") === "off") return;
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.setValueAtTime(1320, ctx.currentTime + 0.08);
    g.gain.setValueAtTime(0.06, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.3);
    o.onended = () => void ctx.close();
  } catch {
    /* audio blocked until user interacts */
  }
}

export function notificationsSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

/** Alerts + sound for new messages outside the open chat; respects muted chats. */
export function useMessageNotifications(userId: string | null, openConversationId: string | null, onOpen: (id: string) => void) {
  const openRef = useRef(openConversationId);
  openRef.current = openConversationId;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notify-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async ({ new: row }) => {
        const message = row as Message;
        if (message.sender_id === userId) return;
        const visible = document.visibilityState === "visible";
        if (visible && openRef.current === message.conversation_id) return;

        const { data: member } = await supabase
          .from("conversation_members")
          .select("muted_until")
          .eq("conversation_id", message.conversation_id)
          .eq("user_id", userId)
          .maybeSingle();
        if (!member || (member.muted_until && new Date(member.muted_until) > new Date())) return;

        ding();
        if (notificationsSupported() && Notification.permission === "granted" && !visible) {
          const { data: sender } = await supabase.from("profiles").select("display_name").eq("id", message.sender_id).maybeSingle();
          const body = message.body ?? (message.kind === "voice" ? "🎤 Voice message" : message.kind === "image" ? "📷 Photo" : "📎 Attachment");
          const n = new Notification(sender?.display_name ?? "New message", { body, tag: message.conversation_id });
          n.onclick = () => {
            window.focus();
            onOpenRef.current(message.conversation_id);
            n.close();
          };
        }
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [userId]);
}
