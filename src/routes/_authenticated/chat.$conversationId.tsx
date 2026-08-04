import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Hash, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  markRead,
  useConversation,
  useCurrentUser,
  useMessages,
  type Message,
} from "@/lib/chat";
import { MessageItem } from "@/components/chat/message-item";
import { Composer } from "@/components/chat/composer";
import { UserAvatar } from "@/components/user-avatar";

export const Route = createFileRoute("/_authenticated/chat/$conversationId")({
  component: ConversationPage,
});

function ConversationPage() {
  const { conversationId } = useParams({ from: "/_authenticated/chat/$conversationId" });
  const { userId } = useCurrentUser();
  const { data: meta } = useConversation(conversationId, userId);
  const { data, refetch } = useMessages(conversationId, userId);
  const [draft, setDraft] = useState<{ replyTo: Message | null; editing: Message | null }>({
    replyTo: null,
    editing: null,
  });
  const bottomRef = useRef<HTMLDivElement>(null);

  const messages = useMemo(() => data?.messages ?? [], [data]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (userId) void markRead(conversationId, userId);
  }, [conversationId, userId, messages.length]);

  if (!userId) return null;

  const conversation = meta?.conversation;
  const others = (meta?.participants ?? []).filter((p) => p.id !== userId);
  const title =
    conversation?.type === "direct" ? (others[0]?.display_name ?? "Direct chat") : (conversation?.name ?? "Chat");
  const subtitle =
    conversation?.type === "direct"
      ? `@${others[0]?.username ?? ""}`
      : `${meta?.members.length ?? 0} members`;

  async function react(message: Message, emoji: string) {
    const existing = (data?.reactions ?? []).find(
      (r) => r.message_id === message.id && r.user_id === userId && r.emoji === emoji,
    );
    if (existing) {
      await supabase.from("message_reactions").delete().eq("id", existing.id);
    } else {
      await supabase
        .from("message_reactions")
        .insert({ message_id: message.id, user_id: userId!, emoji });
    }
    void refetch();
  }

  async function remove(message: Message) {
    const { error } = await supabase
      .from("messages")
      .update({ deleted_at: new Date().toISOString(), body: null })
      .eq("id", message.id);
    if (error) toast.error(error.message);
    void refetch();
  }

  return (
    <div className="flex h-screen w-full flex-col">
      <header className="flex items-center gap-3 border-b border-border bg-surface/80 px-3 py-3 backdrop-blur md:px-5">
        <Link
          to="/chat"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground md:hidden"
          aria-label="Back to conversations"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        {conversation?.type === "channel" ? (
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-muted">
            <Hash className="h-4 w-4 text-muted-foreground" />
          </span>
        ) : (
          <UserAvatar
            name={title}
            path={conversation?.type === "direct" ? others[0]?.avatar_url : conversation?.avatar_url}
            size={44}
            online={
              conversation?.type === "direct" &&
              !!others[0] &&
              Date.now() - new Date(others[0].last_seen).getTime() < 120_000
            }
          />
        )}
        <div className="min-w-0">
          <h1 className="truncate font-display text-base font-semibold">{title}</h1>
          <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            {conversation?.type !== "direct" && <Users className="h-3 w-3" />}
            {subtitle}
          </p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4 md:px-6">
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const showAuthor = !previous || previous.sender_id !== message.sender_id;
          return (
            <MessageItem
              key={message.id}
              message={message}
              sender={data?.profileMap.get(message.sender_id)}
              replyTo={message.reply_to ? messages.find((m) => m.id === message.reply_to) : undefined}
              reactions={(data?.reactions ?? []).filter((r) => r.message_id === message.id)}
              mine={message.sender_id === userId}
              showAuthor={showAuthor}
              read={(meta?.members ?? []).some(
                (m) => m.user_id !== userId && new Date(m.last_read_at) >= new Date(message.created_at),
              )}
              onReply={(m) => setDraft({ replyTo: m, editing: null })}
              onEdit={(m) => setDraft({ replyTo: null, editing: m })}
              onDelete={(m) => void remove(m)}
              onReact={(m, emoji) => void react(m, emoji)}
            />
          );
        })}
        {messages.length === 0 && (
          <p className="py-12 text-center text-sm text-muted-foreground">Say hello 👋</p>
        )}
        <div ref={bottomRef} />
      </div>

      <Composer
        conversationId={conversationId}
        userId={userId}
        draft={draft}
        onClearDraft={() => setDraft({ replyTo: null, editing: null })}
        onSent={() => void refetch()}
      />
    </div>
  );
}
