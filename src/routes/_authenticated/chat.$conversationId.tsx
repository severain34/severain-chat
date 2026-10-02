import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BellOff, ChevronDown, Hash, Pin, Search, Users, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  markRead,
  recordViews,
  togglePinned,
  toggleSaved,
  useConversation,
  useCurrentUser,
  useMessageViews,
  useMessages,
  useMyProfile,
  useSaved,
  useTyping,
  type Message,
  presenceLabel,
} from "@/lib/chat";
import { MessageItem } from "@/components/chat/message-item";
import { Composer } from "@/components/chat/composer";
import { ChatMenu } from "@/components/chat/chat-menu";
import { ForwardDialog } from "@/components/chat/forward-dialog";
import { Lightbox } from "@/components/chat/lightbox";
import { GroupPanel } from "@/components/chat/group-panel";
import { UserAvatar } from "@/components/user-avatar";
import { CallButtons } from "@/components/chat/call-buttons";
import { useI18n } from "@/lib/i18n";

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}


export const Route = createFileRoute("/_authenticated/chat/$conversationId")({
  head: () => ({ meta: [
    { title: "Conversation — Senganeza Severain34+" },
    { name: "description", content: "A private Senganeza Severain34+ conversation." },
    { property: "og:title", content: "Conversation — Senganeza Severain34+" },
    { property: "og:description", content: "A private messaging conversation." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ConversationPage,
});

function ConversationPage() {
  const { conversationId } = useParams({ from: "/_authenticated/chat/$conversationId" });
  const { userId } = useCurrentUser();
  const { data: profile } = useMyProfile(userId);
  const { data: meta, refetch: refetchMeta } = useConversation(conversationId, userId);
  const { data, refetch } = useMessages(conversationId, userId);
  const { data: savedIds, refetch: refetchSaved } = useSaved(userId);
  const [draft, setDraft] = useState<{ replyTo: Message | null; editing: Message | null }>({
    replyTo: null,
    editing: null,
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  const [mediaIndex, setMediaIndex] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const { t } = useI18n();

  function onScroll() {
    const el = listRef.current;
    if (!el) return;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 120);
  }


  const messages = useMemo(() => {
    const now = Date.now();
    return (data?.messages ?? []).filter((m) => !m.expires_at || new Date(m.expires_at).getTime() > now);
  }, [data]);

  const mediaMessages = useMemo(
    () => messages.filter((m) => (m.kind === "image" || m.kind === "video") && !m.deleted_at),
    [messages],
  );
  const sharedMessages = useMemo(
    () => messages.filter((m) => !m.deleted_at && (!!m.attachment_url || /https?:\/\/\S+/i.test(m.body ?? ""))),
    [messages],
  );
  const pinned = useMemo(() => messages.filter((m) => m.pinned_at && !m.deleted_at), [messages]);
  const matches = useMemo(() => {
    const clean = term.trim().toLowerCase();
    if (clean.length < 2) return [] as Message[];
    return messages.filter((m) => (m.body ?? "").toLowerCase().includes(clean));
  }, [messages, term]);

  const { typers, notifyTyping } = useTyping(conversationId, userId, profile?.display_name ?? "Someone");
  const { data: viewCounts } = useMessageViews(
    conversationId,
    messages.map((m) => m.id),
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (userId) void markRead(conversationId, userId);
  }, [conversationId, userId, messages.length]);

  useEffect(() => {
    if (!userId || meta?.conversation?.type !== "channel") return;
    void recordViews(
      messages.filter((m) => m.sender_id !== userId).map((m) => m.id),
      userId,
    );
  }, [userId, meta?.conversation?.type, messages.length]);

  useEffect(() => {
    const otherId = meta?.conversation?.type === "direct" ? meta.participants.find((person) => person.id !== userId)?.id : null;
    if (!otherId) return;
    const channel = supabase.channel(`presence-profile-${otherId}`).on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${otherId}` },
      () => void refetchMeta(),
    ).subscribe();
    const timer = window.setInterval(() => void refetchMeta(), 30_000);
    return () => { window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [meta?.conversation?.type, meta?.participants, userId, refetchMeta]);

  if (!userId) return null;

  const conversation = meta?.conversation;
  const membership = (meta?.members ?? []).find((m) => m.user_id === userId);
  const muted = !!membership?.muted_until && new Date(membership.muted_until) > new Date();
  const others = (meta?.participants ?? []).filter((p) => p.id !== userId);
  const title =
    conversation?.type === "direct" ? (others[0]?.display_name ?? "Direct chat") : (conversation?.name ?? "Chat");
  const subtitle =
    typers.length > 0
      ? `${typers.join(", ")} typing…`
      : conversation?.type === "direct"
        ? presenceLabel(others[0], t("online"), t("lastSeen"))
        : `${meta?.members.length ?? 0} members`;

  async function react(message: Message, emoji: string) {
    const existing = (data?.reactions ?? []).find(
      (r) => r.message_id === message.id && r.user_id === userId && r.emoji === emoji,
    );
    if (existing) {
      await supabase.from("message_reactions").delete().eq("id", existing.id);
    } else {
      await supabase.from("message_reactions").insert({ message_id: message.id, user_id: userId!, emoji });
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

  function scrollTo(id: string) {
    document.getElementById(`message-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="flex h-screen w-full">
      <div className="relative flex min-w-0 flex-1 flex-col">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-surface/80 px-3 py-3 backdrop-blur md:px-5">

        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/chat"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground md:hidden"
            aria-label="Back to conversations"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          {conversation?.type === "channel" ? (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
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
                others[0].show_last_seen !== false &&
                Date.now() - new Date(others[0].last_seen).getTime() < 120_000
              }
            />
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-semibold">{title}</h1>
            <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
              {conversation?.type !== "direct" && <Users className="h-3 w-3" />}
              {muted && <BellOff className="h-3 w-3" />}
              {subtitle}
            </p>
          </div>
        </div>

        {conversation && (
          <div className="flex items-center gap-1">
            {conversation.type === "direct" && others[0] && userId && (
              <CallButtons otherId={others[0].id} conversationId={conversationId} />
            )}
            <ChatMenu
              conversation={conversation}
              membership={membership}
              userId={userId}
              onSearch={() => setSearchOpen((v) => !v)}
              onInfo={() => setInfoOpen((v) => !v)}
              onChanged={() => void refetchMeta()}
            />
          </div>
        )}
      </header>

      {pinned.length > 0 && (
        <button
          type="button"
          onClick={() => scrollTo(pinned[pinned.length - 1]!.id)}
          className="flex items-center gap-2 border-b border-border bg-primary/10 px-4 py-2 text-left text-xs text-primary"
        >
          <Pin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            Pinned: {pinned[pinned.length - 1]!.body ?? pinned[pinned.length - 1]!.attachment_name ?? "Attachment"}
          </span>
          <span className="ml-auto shrink-0 opacity-70">{pinned.length}</span>
        </button>
      )}

      {searchOpen && (
        <div className="border-b border-border bg-surface px-3 py-2 md:px-5">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              autoFocus
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search in this chat"
              className="w-full bg-transparent text-sm outline-none"
            />
            <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
          {matches.length > 0 && (
            <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
              {matches.map((match) => (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => scrollTo(match.id)}
                  className="block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent"
                >
                  {match.body}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div ref={listRef} onScroll={onScroll} className="chat-wallpaper relative flex-1 space-y-1.5 overflow-y-auto px-3 py-4 md:px-6">
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const showAuthor = !previous || previous.sender_id !== message.sender_id;
          const showDate =
            !previous || new Date(previous.created_at).toDateString() !== new Date(message.created_at).toDateString();
          return (
            <div key={message.id} className="space-y-3">
              {showDate && (
                <div className="flex justify-center">
                  <span className="rounded-full bg-surface px-3 py-1 text-[11px] text-muted-foreground shadow-sm">
                    {dayLabel(message.created_at)}
                  </span>
                </div>
              )}
              <MessageItem
                message={message}
                sender={data?.profileMap.get(message.sender_id)}
                replyTo={message.reply_to ? messages.find((m) => m.id === message.reply_to) : undefined}
                reactions={(data?.reactions ?? []).filter((r) => r.message_id === message.id)}
                mine={message.sender_id === userId}
                showAuthor={showAuthor}
                saved={!!savedIds?.has(message.id)}
                views={conversation?.type === "channel" ? viewCounts?.get(message.id) : undefined}
                highlight={term.trim().length > 1 && matches.some((m) => m.id === message.id)}
                read={(meta?.members ?? []).some(
                  (m) => m.user_id !== userId && new Date(m.last_read_at) >= new Date(message.created_at),
                )}
                onReply={(m) => setDraft({ replyTo: m, editing: null })}
                onEdit={(m) => setDraft({ replyTo: null, editing: m })}
                onDelete={(m) => void remove(m)}
                onReact={(m, emoji) => void react(m, emoji)}
                onPin={(m) => void togglePinned(m, userId).then(() => refetch())}
                onSave={(m) => void toggleSaved(userId, m.id, !!savedIds?.has(m.id)).then(() => refetchSaved())}
                onForward={(m) => setForwarding(m)}
                onOpenMedia={(m) => setMediaIndex(mediaMessages.findIndex((x) => x.id === m.id))}
                onJumpTo={scrollTo}
              />
            </div>
          );
        })}
        {messages.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Say hello 👋</p>}
        {typers.length > 0 && (
          <p className="px-1 text-xs italic text-muted-foreground">{typers.join(", ")} is typing…</p>
        )}
        <div ref={bottomRef} />
      </div>

      {!atBottom && (
        <button
          type="button"
          onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
          aria-label="Scroll to latest messages"
          className="absolute bottom-24 right-6 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground shadow-lg hover:text-foreground"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      )}

      <Composer
        conversationId={conversationId}
        userId={userId}
        draft={draft}
        disappearingSeconds={conversation?.disappearing_seconds ?? 0}
        onTyping={notifyTyping}
        onClearDraft={() => setDraft({ replyTo: null, editing: null })}
        onSent={() => void refetch()}
      />

      {forwarding && (
        <ForwardDialog message={forwarding} userId={userId} onClose={() => setForwarding(null)} />
      )}

      {mediaIndex !== null && mediaIndex >= 0 && (
        <Lightbox
          items={mediaMessages}
          index={mediaIndex}
          onIndex={setMediaIndex}
          onClose={() => setMediaIndex(null)}
        />
      )}
      </div>

      {infoOpen && conversation && (
        <GroupPanel
          conversation={conversation}
          members={meta?.members ?? []}
          participants={meta?.participants ?? []}
          shared={sharedMessages}
          userId={userId}
          onClose={() => setInfoOpen(false)}
          onChanged={() => void refetchMeta()}
          onOpenMedia={(m) => setMediaIndex(mediaMessages.findIndex((x) => x.id === m.id))}
        />
      )}
    </div>
  );
}

