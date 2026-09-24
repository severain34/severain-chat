import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { Archive, BellOff, Hash, LogOut, MessageCircle, Pin, Plus, Search, Star, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  findOrCreateDirect,
  useConversations,
  useGlobalSearch,
  useMyProfile,
  type ConversationSummary,
} from "@/lib/chat";

import { UserAvatar } from "@/components/user-avatar";
import { ThemeToggle } from "@/components/theme-toggle";
import { NewChatDialog } from "@/components/chat/new-chat-dialog";
import { ProfileDialog } from "@/components/chat/profile-dialog";
import { StoriesPanel } from "@/components/chat/stories-panel";
import { ChannelsPanel, ContactsPanel, SavedPanel } from "@/components/chat/side-panels";
import { AiPanel, CallsPanel } from "@/components/chat/calls-panel";
import { Phone, Sparkles } from "lucide-react";

type Tab = "chats" | "contacts" | "stories" | "channels" | "saved" | "calls" | "ai";

export function ChatSidebar({ userId, className = "" }: { userId: string; className?: string }) {
  const [tab, setTab] = useState<Tab>("chats");
  const [term, setTerm] = useState("");
  const [newChat, setNewChat] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { data: conversations } = useConversations(userId);
  const { data: profile, refetch: refetchProfile } = useMyProfile(userId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const params = useParams({ strict: false }) as { conversationId?: string };

  const { data: search } = useGlobalSearch(term, userId, conversations ?? []);
  const searching = term.trim().length >= 2;

  const filtered = (conversations ?? []).filter((row) =>
    row.title.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const archived = filtered.filter((row) => row.membership.archived);
  const active = filtered.filter((row) => !row.membership.archived);
  const pinnedChats = active.filter((row) => row.membership.pinned);
  const regular = active.filter((row) => !row.membership.pinned);

  async function openDirect(otherId: string) {
    const id = await findOrCreateDirect(userId, otherId);
    setTerm("");
    void navigate({ to: "/chat/$conversationId", params: { conversationId: id } });
  }



  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  function renderRow(row: ConversationSummary) {
    const muted = !!row.membership.muted_until && new Date(row.membership.muted_until) > new Date();
    return (
      <Link
        key={row.conversation.id}
        to="/chat/$conversationId"
        params={{ conversationId: row.conversation.id }}
        className={`flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-accent ${
          params.conversationId === row.conversation.id ? "bg-accent" : ""
        }`}
      >
        <UserAvatar name={row.title} path={row.avatarPath} size={44} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1">
              {row.membership.pinned && <Pin className="h-3 w-3 shrink-0 text-muted-foreground" />}
              <span className="truncate text-sm font-medium">{row.title}</span>
            </span>
            <span className="shrink-0 text-[10px] text-muted-foreground">
              {row.lastMessage
                ? new Date(row.lastMessage.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : ""}
            </span>
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-xs text-muted-foreground">
              {row.lastMessage?.deleted_at
                ? "Message deleted"
                : (row.lastMessage?.body ?? row.lastMessage?.attachment_name ?? "No messages yet")}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {muted && <BellOff className="h-3 w-3 text-muted-foreground" />}
              {row.unread > 0 && !muted && (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                  {row.unread}
                </span>
              )}
            </span>
          </span>
        </span>
      </Link>
    );
  }

  return (
    <aside className={`flex h-full flex-col border-r border-border bg-surface ${className}`}>
      <header className="flex items-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <UserAvatar name={profile?.display_name ?? "You"} path={profile?.avatar_url} size={40} online />
          <span className="min-w-0">
            <span className="block truncate font-display text-sm font-semibold">
              {profile?.display_name ?? "Your profile"}
            </span>
            <span className="block truncate text-xs text-muted-foreground">@{profile?.username ?? "…"}</span>
          </span>
        </button>
        <ThemeToggle />
        <button
          type="button"
          onClick={() => void signOut()}
          aria-label="Sign out"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-destructive"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      <div className="px-3 pb-2">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search conversations"
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      <nav className="flex gap-1 px-3 pb-2">
        {(
          [
            ["chats", MessageCircle],
            ["stories", Plus],
            ["channels", Hash],
            ["calls", Phone],
            ["contacts", Users],
            ["saved", Star],
            ["ai", Sparkles],
          ] as const
        ).map(([value, Icon]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            aria-label={value}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium capitalize transition-colors ${
              tab === value ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{value}</span>
          </button>
        ))}
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "chats" && (
          <div className="space-y-1 p-2">
            <button
              type="button"
              onClick={() => setNewChat(true)}
              className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <Plus className="h-4 w-4" /> New conversation
            </button>

            {pinnedChats.length > 0 && (
              <>
                <p className="px-2 pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Pinned
                </p>
                {pinnedChats.map(renderRow)}
                <div className="my-1 border-t border-border" />
              </>
            )}

            {regular.map(renderRow)}

            {archived.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  className="mt-2 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-xs text-muted-foreground hover:bg-accent"
                >
                  <Archive className="h-3.5 w-3.5" /> Archived ({archived.length})
                </button>
                {showArchived && archived.map(renderRow)}
              </>
            )}

            {searching && (search?.people.length || search?.messages.length) ? (
              <>
                {search.people.length > 0 && (
                  <>
                    <p className="px-2 pt-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      People
                    </p>
                    {search.people.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => void openDirect(person.id)}
                        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-accent"
                      >
                        <UserAvatar name={person.display_name} path={person.avatar_url} size={36} />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{person.display_name}</span>
                          <span className="block truncate text-xs text-muted-foreground">@{person.username}</span>
                        </span>
                      </button>
                    ))}
                  </>
                )}
                {search.messages.length > 0 && (
                  <>
                    <p className="px-2 pt-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Messages
                    </p>
                    {search.messages.map(({ message, title }) => (
                      <Link
                        key={message.id}
                        to="/chat/$conversationId"
                        params={{ conversationId: message.conversation_id }}
                        className="block rounded-xl px-2 py-2 hover:bg-accent"
                      >
                        <span className="block truncate text-xs font-medium">{title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{message.body}</span>
                      </Link>
                    ))}
                  </>
                )}
              </>
            ) : null}

            {filtered.length === 0 && !searching && (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">No conversations yet.</p>
            )}

          </div>
        )}

        {tab === "contacts" && <ContactsPanel userId={userId} />}
        {tab === "stories" && <StoriesPanel userId={userId} />}
        {tab === "channels" && <ChannelsPanel userId={userId} />}
        {tab === "saved" && <SavedPanel userId={userId} />}
        {tab === "calls" && <CallsPanel userId={userId} />}
        {tab === "ai" && <AiPanel />}
      </div>

      {newChat && (
        <NewChatDialog
          userId={userId}
          onClose={() => setNewChat(false)}
          onCreated={(id) => {
            setNewChat(false);
            void navigate({ to: "/chat/$conversationId", params: { conversationId: id } });
          }}
        />
      )}

      {profileOpen && profile && (
        <ProfileDialog profile={profile} onClose={() => setProfileOpen(false)} onSaved={() => void refetchProfile()} />
      )}
    </aside>
  );
}
