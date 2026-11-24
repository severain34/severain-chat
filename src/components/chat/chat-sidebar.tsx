import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { Bell, BellOff, Bot, Clapperboard, Eye, EyeOff, Hash, MessageCircle, Pin, Plus, Search, Settings, ShieldCheck, Star, Users } from "lucide-react";
import { useIsAdmin } from "@/components/chat/admin-panel";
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
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSelect } from "@/components/chat/language-select";
import { useI18n } from "@/lib/i18n";
import { useActivity } from "@/lib/social";
import { BrandLogo } from "@/components/brand-logo";

type Tab = "chats" | "reels" | "contacts" | "stories" | "channels" | "saved" | "calls" | "ai";
export type CentralView = "reels" | "calls" | "ai" | "settings" | "admin" | "activity" | null;

export function ChatSidebar({ userId, className = "", centralView, onCentralView }: { userId: string; className?: string; centralView?: CentralView; onCentralView?: (view: CentralView) => void }) {
  const [tab, setTab] = useState<Tab>("chats");
  const [term, setTerm] = useState("");
  const [newChat, setNewChat] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { data: conversations } = useConversations(userId);
  const { data: profile, refetch: refetchProfile } = useMyProfile(userId);
  const { data: isAdmin } = useIsAdmin(userId);
  const { data: activity } = useActivity(userId);
  const unreadActivity = activity?.filter(row => !row.read_at).length ?? 0;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { conversationId?: string };
  const { t } = useI18n();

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

  async function toggleHide(row: ConversationSummary) {
    await supabase.from("conversation_members").update({ archived: !row.membership.archived })
      .eq("conversation_id", row.conversation.id).eq("user_id", userId);
    void queryClient.invalidateQueries();
  }


  function renderRow(row: ConversationSummary) {
    const muted = !!row.membership.muted_until && new Date(row.membership.muted_until) > new Date();
    return (
      <Link
        key={row.conversation.id}
        to="/chat/$conversationId"
        params={{ conversationId: row.conversation.id }}
        onClick={() => onCentralView?.(null)}
        className={`group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-accent ${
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
              <button
                type="button"
                title={row.membership.archived ? "Garura" : "Hisha ikiganiro"}
                onClick={(event) => { event.preventDefault(); event.stopPropagation(); void toggleHide(row); }}
                className="hidden rounded-md p-1 text-muted-foreground hover:bg-background hover:text-foreground group-hover:inline-flex"
              >
                {row.membership.archived ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </span>
          </span>
        </span>
      </Link>
    );
  }

  return (
    <aside className={`flex h-full border-r border-border bg-surface ${className}`}>
      <div className="group/nav relative w-[76px] shrink-0 border-r border-border bg-rail md:w-3">
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 hidden w-3 items-center justify-center md:flex">
          <span className="h-16 w-1 rounded-r-full bg-primary/70 shadow-sm" />
        </div>
      <nav aria-label="Main navigation" className="flex h-full w-[76px] shrink-0 flex-col items-center border-r border-border bg-rail px-2 py-3 md:absolute md:inset-y-0 md:left-0 md:z-40 md:-translate-x-full md:border md:shadow-2xl md:opacity-0 md:transition-all md:duration-200 md:group-hover/nav:translate-x-0 md:group-hover/nav:opacity-100 md:group-focus-within/nav:translate-x-0 md:group-focus-within/nav:opacity-100">
        <BrandLogo compact className="mb-4" />
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
          {(
            [
              ["chats", MessageCircle, t("chats")],
              ["reels", Clapperboard, t("reels")],
              ["activity", Bell, t("notifications")],
              ["stories", Plus, t("stories")],
              ["channels", Hash, t("channels")],
              ["calls", Phone, t("calls")],
              ["contacts", Users, t("contacts")],
              ["saved", Star, t("saved")],
              ["ai", Bot, t("ai")],
              ["settings", Settings, t("settings")],
              ...(isAdmin ? ([["admin", ShieldCheck, "Admin"]] as const) : []),
            ] as const
          ).map(([value, Icon, label]) => {
            const active = centralView === value || (!centralView && tab === value);
            return (
              <Button variant="ghost" key={value} type="button" onClick={() => {
                if (value === "reels" || value === "calls" || value === "ai" || value === "settings" || value === "admin" || value === "activity") {
                  onCentralView?.(value);
                } else {
                  onCentralView?.(null);
                  setTab(value);
                }
              }} title={label}
                className={`group relative flex h-auto w-[60px] flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium transition-all ${active ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                {active && <span className="absolute -left-2 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-primary" />}
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${active ? "bg-primary text-primary-foreground shadow-md" : "group-hover:bg-accent"}`}>
                  <Icon className="h-[18px] w-[18px]" />
                  {value === "activity" && unreadActivity > 0 && <span className="absolute right-0 top-0 rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">{unreadActivity > 99 ? "99+" : unreadActivity}</span>}
                </span>
                <span className="max-w-full truncate">{label}</span>
              </Button>
            );
          })}
        </div>
        <LanguageSelect compact />
      </nav>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2 px-3 py-3">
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
      </header>

      <div className="px-3 pb-2">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={t("search")}
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "chats" && (
          <div className="space-y-1 p-2">
            <button
              type="button"
              onClick={() => setNewChat(true)}
              className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <Plus className="h-4 w-4" /> {t("newChat")}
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
                  <EyeOff className="h-3.5 w-3.5" /> Ibiganiro bihishwe ({archived.length})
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
      </div>
    </aside>
  );
}
