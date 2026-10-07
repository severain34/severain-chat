import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;
export type Message = Tables<"messages">;
export type Conversation = Tables<"conversations">;
export type Member = Tables<"conversation_members">;
export type Reaction = Tables<"message_reactions">;
export type Story = Tables<"stories">;

export function presenceLabel(profile: Profile | null | undefined, onlineText = "online", lastSeenText = "last seen") {
  if (!profile || profile.show_last_seen === false) return `${lastSeenText} recently`;
  const seen = new Date(profile.last_seen);
  if (Date.now() - seen.getTime() < 120_000) return onlineText;
  const today = seen.toDateString() === new Date().toDateString();
  return `${lastSeenText} ${today ? seen.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : seen.toLocaleDateString([], { day: "numeric", month: "short" })}`;
}

export type ConversationSummary = {
  conversation: Conversation;
  membership: Member;
  participants: Profile[];
  lastMessage: Message | null;
  unread: number;
  title: string;
  avatarPath: string | null;
};

export function useCurrentUser() {
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUserId(data.user?.id ?? null);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return { userId, ready };
}

export function useMyProfile(userId: string | null) {
  return useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

async function fetchProfiles(ids: string[]) {
  if (ids.length === 0) return new Map<string, Profile>();
  const { data, error } = await supabase.from("profiles").select("*").in("id", ids);
  if (error) throw error;
  return new Map((data ?? []).map((p) => [p.id, p]));
}

export function useConversations(userId: string | null) {
  return useQuery({
    queryKey: ["conversations", userId],
    enabled: !!userId,
    queryFn: async (): Promise<ConversationSummary[]> => {
      const { data: memberships, error } = await supabase
        .from("conversation_members")
        .select("*")
        .eq("user_id", userId!);
      if (error) throw error;
      const ids = (memberships ?? []).map((m) => m.conversation_id);
      if (ids.length === 0) return [];

      const [{ data: convs }, { data: allMembers }, { data: recent }] = await Promise.all([
        supabase.from("conversations").select("*").in("id", ids),
        supabase.from("conversation_members").select("*").in("conversation_id", ids),
        supabase
          .from("messages")
          .select("*")
          .in("conversation_id", ids)
          .order("created_at", { ascending: false })
          .limit(400),
      ]);

      const profileMap = await fetchProfiles([...new Set((allMembers ?? []).map((m) => m.user_id))]);

      const summaries: ConversationSummary[] = (convs ?? []).map((conversation) => {
        const membership = (memberships ?? []).find((m) => m.conversation_id === conversation.id)!;
        const participants = (allMembers ?? [])
          .filter((m) => m.conversation_id === conversation.id && m.user_id !== userId)
          .map((m) => profileMap.get(m.user_id))
          .filter((p): p is Profile => !!p);
        const lastMessage = (recent ?? []).find((m) => m.conversation_id === conversation.id) ?? null;
        const unread = (recent ?? []).filter(
          (m) =>
            m.conversation_id === conversation.id &&
            m.sender_id !== userId &&
            new Date(m.created_at) > new Date(membership.last_read_at),
        ).length;
        const other = participants[0];
        return {
          conversation,
          membership,
          participants,
          lastMessage,
          unread,
          title:
            conversation.type === "direct"
              ? (other?.display_name ?? "Direct chat")
              : (conversation.name ?? "Untitled"),
          avatarPath: conversation.type === "direct" ? (other?.avatar_url ?? null) : conversation.avatar_url,
        };
      });

      return summaries.sort(
        (a, b) =>
          new Date(b.conversation.last_message_at).getTime() -
          new Date(a.conversation.last_message_at).getTime(),
      );
    },
  });
}

export function useConversation(conversationId: string, userId: string | null) {
  return useQuery({
    queryKey: ["conversation", conversationId],
    enabled: !!userId,
    queryFn: async () => {
      const [{ data: conversation, error }, { data: members }] = await Promise.all([
        supabase.from("conversations").select("*").eq("id", conversationId).maybeSingle(),
        supabase.from("conversation_members").select("*").eq("conversation_id", conversationId),
      ]);
      if (error) throw error;
      const profileMap = await fetchProfiles((members ?? []).map((m) => m.user_id));
      const participants = (members ?? [])
        .map((m) => profileMap.get(m.user_id))
        .filter((p): p is Profile => !!p);
      return { conversation, members: members ?? [], participants };
    },
  });
}

export function useMessages(conversationId: string, userId: string | null) {
  return useQuery({
    queryKey: ["messages", conversationId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      const messages = data ?? [];
      const [profileMap, reactions] = await Promise.all([
        fetchProfiles([...new Set(messages.map((m) => m.sender_id))]),
        messages.length
          ? supabase
              .from("message_reactions")
              .select("*")
              .in(
                "message_id",
                messages.map((m) => m.id),
              )
          : Promise.resolve({ data: [] as Reaction[] }),
      ]);
      return { messages, profileMap, reactions: reactions.data ?? [] };
    },
  });
}

export function useRealtimeConversation(conversationId: string | null, userId: string | null) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`realtime-${conversationId ?? "all"}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
        if (conversationId) queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => {
        if (conversationId) queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, () => {
        queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, userId, queryClient]);
}

export function useContacts(userId: string | null) {
  return useQuery({
    queryKey: ["contacts", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("contacts").select("*").eq("user_id", userId!);
      if (error) throw error;
      const profileMap = await fetchProfiles((data ?? []).map((c) => c.contact_id));
      return (data ?? [])
        .map((c) => ({ contact: c, profile: profileMap.get(c.contact_id) }))
        .filter((row): row is { contact: Tables<"contacts">; profile: Profile } => !!row.profile);
    },
  });
}

export function useStories(userId: string | null) {
  return useQuery({
    queryKey: ["stories", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("*")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      if (error) throw error;
      const stories = data ?? [];
      const profileMap = await fetchProfiles([...new Set(stories.map((s) => s.user_id))]);
      return stories
        .map((story) => ({ story, author: profileMap.get(story.user_id) }))
        .filter((row): row is { story: Story; author: Profile } => !!row.author);
    },
  });
}

export function useChannels(userId: string | null) {
  return useQuery({
    queryKey: ["channels", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("*")
        .eq("type", "channel")
        .order("last_message_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export async function findOrCreateDirect(userId: string, otherId: string) {
  const { data: mine } = await supabase.from("conversation_members").select("conversation_id").eq("user_id", userId);
  const ids = (mine ?? []).map((m) => m.conversation_id);
  if (ids.length) {
    const { data: shared } = await supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", otherId)
      .in("conversation_id", ids);
    const sharedIds = (shared ?? []).map((s) => s.conversation_id);
    if (sharedIds.length) {
      const { data: direct } = await supabase
        .from("conversations")
        .select("*")
        .eq("type", "direct")
        .in("id", sharedIds)
        .limit(1);
      if (direct && direct[0]) return direct[0].id;
    }
  }

  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ type: "direct", created_by: userId })
    .select()
    .single();
  if (error) throw error;

  const { error: memberError } = await supabase.from("conversation_members").insert([
    { conversation_id: created.id, user_id: userId, role: "admin" },
    { conversation_id: created.id, user_id: otherId, role: "member" },
  ]);
  if (memberError) throw memberError;
  return created.id;
}

export async function createGroup(
  userId: string,
  name: string,
  memberIds: string[],
  type: "group" | "channel",
  description?: string,
) {
  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ type, name, description: description ?? null, created_by: userId })
    .select()
    .single();
  if (error) throw error;

  const rows = [
    { conversation_id: created.id, user_id: userId, role: "admin" },
    ...memberIds.map((id) => ({ conversation_id: created.id, user_id: id, role: "member" })),
  ];
  const { error: memberError } = await supabase.from("conversation_members").insert(rows);
  if (memberError) throw memberError;
  return created.id;
}

export async function markRead(conversationId: string, userId: string) {
  await supabase
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
}

export async function searchProfiles(term: string, excludeId: string) {
  const clean = term.trim();
  if (clean.length < 2) return [] as Profile[];
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`)
    .neq("id", excludeId)
    .limit(20);
  if (error) throw error;
  return data ?? [];
}

export async function searchMessages(term: string) {
  const clean = term.trim();
  if (clean.length < 2) return [] as Message[];
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .ilike("body", `%${clean}%`)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}

/* ---------------------------------------------------------------------------
 * Extended feature layer: pins, saves, mute/archive, typing, forwarding,
 * blocks, follows, story reactions, view counts and disappearing messages.
 * ------------------------------------------------------------------------ */

export type Saved = Tables<"saved_messages">;
export type Follow = Tables<"follows">;
export type Blocked = Tables<"blocked_users">;

export const STICKERS = ["🐱", "🐶", "🦊", "🐼", "🐨", "🦄", "🐧", "🦉", "🐢", "🐙", "🌈", "⚡", "🌸", "🍕", "🎉", "🏆"];
export const EMOJIS = [
  "😀","😃","😄","😁","😆","😅","😂","🤣","🥲","😊","😇","🙂","🙃","😉","😌","😍","🥰","😘","😗","😙","😚","😋","😛","😝","😜","🤪","🤨","🧐","🤓","😎","🥸","🤩","🥳","😏","😒","😞","😔","😟","😕","🙁","😣","😖","😫","😩","🥺","😢","😭","😤","😠","😡","🤬","🤯","😳","🥵","🥶","😱","😨","😰","😥","😓","🤗","🤔","🤭","🤫","🤥","😶","😐","😑","😬","🙄","😯","😦","😧","😮","😲","🥱","😴","🤤","😪","😵","🤐","🥴","🤢","🤮","🤧","😷","🤒","🤕","🤑","🤠","😈","👿","👹","👺","🤡","💩","👻","💀","👽","🤖","🎃","😺","😸","😹","😻","😼","😽","🙀","😿","😾",
  "👋","🤚","🖐️","✋","🖖","👌","🤌","🤏","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝️","👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🤝","🙏","✍️","💅","💪","🦾","👀","👁️","👄","💋","🧠","🫶",
  "❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❣️","💕","💞","💓","💗","💖","💘","💝","💯","💢","💥","💫","💦","💨","🔥","✨","⭐","🌟","⚡","🌈","☀️","🌙","☁️","❄️","🌊",
  "🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🐔","🐧","🐦","🦄","🐝","🦋","🐢","🐍","🐙","🐬","🐳","🌸","🌹","🌻","🌴","🍀",
  "🍎","🍌","🍉","🍇","🍓","🍒","🍑","🥭","🍍","🥥","🥑","🍔","🍟","🍕","🌭","🌮","🍿","🍩","🍪","🎂","🍰","🍫","🍬","☕","🍵","🥤","🍺","🍷",
  "⚽","🏀","🏈","⚾","🎾","🏐","🎱","🏓","🥊","🏆","🥇","🎮","🎲","🎯","🎸","🎹","🎤","🎧","🎬","🎨",
  "🚗","🚕","🚌","🏎️","🚓","🚑","✈️","🚀","🛸","🚲","⛵","🏠","🏝️","🗽","🗼",
  "📱","💻","⌚","📷","💡","💰","💎","🎁","🎉","🎊","🎈","📌","📎","✏️","📚","🔒","🔑","⏰","✅","❌","❓","❗","⚠️","🇸🇸","🇺🇸","🇬🇧","🇰🇪","🇺🇬",
];

export function useTyping(conversationId: string | null, userId: string | null, name: string) {
  const [typers, setTypers] = useState<string[]>([]);
  const [channel, setChannel] = useState<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!conversationId || !userId) return;
    const ch = supabase.channel(`typing:${conversationId}`, { config: { broadcast: { self: false } } });
    const timers = new Map<string, number>();
    ch.on("broadcast", { event: "typing" }, ({ payload }) => {
      const who = payload as { id: string; name: string };
      if (who.id === userId) return;
      setTypers((prev) => (prev.includes(who.name) ? prev : [...prev, who.name]));
      const existing = timers.get(who.name);
      if (existing) window.clearTimeout(existing);
      timers.set(
        who.name,
        window.setTimeout(() => setTypers((prev) => prev.filter((n) => n !== who.name)), 3000),
      );
    }).subscribe();
    setChannel(ch);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      void supabase.removeChannel(ch);
      setChannel(null);
      setTypers([]);
    };
  }, [conversationId, userId]);

  function notifyTyping() {
    if (!channel || !userId) return;
    void channel.send({ type: "broadcast", event: "typing", payload: { id: userId, name } });
  }

  return { typers, notifyTyping };
}

export function useSavedMessages(userId: string | null) {
  return useQuery({
    queryKey: ["saved", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_messages")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const rows = data ?? [];
      if (rows.length === 0) return [] as { saved: Saved; message: Message }[];
      const { data: messages } = await supabase
        .from("messages")
        .select("*")
        .in("id", rows.map((r) => r.message_id));
      const map = new Map((messages ?? []).map((m) => [m.id, m]));
      return rows
        .map((saved) => ({ saved, message: map.get(saved.message_id) }))
        .filter((row): row is { saved: Saved; message: Message } => !!row.message);
    },
  });
}

export async function toggleSaved(userId: string, messageId: string, currentlySaved: boolean) {
  if (currentlySaved) {
    await supabase.from("saved_messages").delete().eq("user_id", userId).eq("message_id", messageId);
  } else {
    await supabase.from("saved_messages").insert({ user_id: userId, message_id: messageId });
  }
}

export async function togglePinned(message: Message, userId: string) {
  await supabase
    .from("messages")
    .update(
      message.pinned_at
        ? { pinned_at: null, pinned_by: null }
        : { pinned_at: new Date().toISOString(), pinned_by: userId },
    )
    .eq("id", message.id);
}

export async function forwardMessage(message: Message, targetConversationId: string, userId: string) {
  const { error } = await supabase.from("messages").insert({
    conversation_id: targetConversationId,
    sender_id: userId,
    kind: message.kind,
    body: message.body,
    attachment_url: message.attachment_url,
    attachment_name: message.attachment_name,
    attachment_size: message.attachment_size,
    duration_ms: message.duration_ms,
    forwarded_from: message.id,
  });
  if (error) throw error;
}

export async function setMemberFlags(
  conversationId: string,
  userId: string,
  patch: { pinned?: boolean; archived?: boolean; muted_until?: string | null },
) {
  await supabase
    .from("conversation_members")
    .update(patch)
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
}

export async function setDisappearing(conversationId: string, seconds: number) {
  await supabase.from("conversations").update({ disappearing_seconds: seconds }).eq("id", conversationId);
}

export function useBlocked(userId: string | null) {
  return useQuery({
    queryKey: ["blocked", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("blocked_users").select("*").eq("user_id", userId!);
      if (error) throw error;
      const rows = data ?? [];
      const profileMap = await fetchProfiles(rows.map((r) => r.blocked_id));
      return rows.map((row) => ({ row, profile: profileMap.get(row.blocked_id) ?? null }));
    },
  });
}

export async function toggleBlocked(userId: string, otherId: string, blocked: boolean) {
  if (blocked) {
    await supabase.from("blocked_users").delete().eq("user_id", userId).eq("blocked_id", otherId);
  } else {
    await supabase.from("blocked_users").insert({ user_id: userId, blocked_id: otherId });
  }
}

export function useFollowStats(profileId: string | null, userId: string | null) {
  return useQuery({
    queryKey: ["follows", profileId, userId],
    enabled: !!profileId,
    queryFn: async () => {
      const [{ data: followers }, { data: following }] = await Promise.all([
        supabase.from("follows").select("*").eq("followed_id", profileId!),
        supabase.from("follows").select("*").eq("follower_id", profileId!),
      ]);
      return {
        followers: (followers ?? []).length,
        following: (following ?? []).length,
        isFollowing: (followers ?? []).some((f) => f.follower_id === userId),
      };
    },
  });
}

export async function toggleFollow(userId: string, targetId: string, following: boolean) {
  if (following) {
    await supabase.from("follows").delete().eq("follower_id", userId).eq("followed_id", targetId);
  } else {
    await supabase.from("follows").insert({ follower_id: userId, followed_id: targetId });
  }
}

export function useProfileByUsername(username: string) {
  return useQuery({
    queryKey: ["profile-by-username", username],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("username", username).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useStoryReactions(storyIds: string[]) {
  return useQuery({
    queryKey: ["story-reactions", storyIds.join(",")],
    enabled: storyIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("story_reactions").select("*").in("story_id", storyIds);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export async function reactToStory(storyId: string, userId: string, emoji: string, exists: boolean) {
  if (exists) {
    await supabase
      .from("story_reactions")
      .delete()
      .eq("story_id", storyId)
      .eq("user_id", userId)
      .eq("emoji", emoji);
  } else {
    await supabase.from("story_reactions").insert({ story_id: storyId, user_id: userId, emoji });
  }
}

export async function recordViews(messageIds: string[], userId: string) {
  if (messageIds.length === 0) return;
  await supabase
    .from("message_views")
    .upsert(
      messageIds.map((message_id) => ({ message_id, viewer_id: userId })),
      { onConflict: "message_id,viewer_id", ignoreDuplicates: true },
    );
}

export function useMessageViews(conversationId: string, messageIds: string[]) {
  return useQuery({
    queryKey: ["message-views", conversationId, messageIds.length],
    enabled: messageIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("message_views").select("message_id").in("message_id", messageIds);
      const counts = new Map<string, number>();
      (data ?? []).forEach((row) => counts.set(row.message_id, (counts.get(row.message_id) ?? 0) + 1));
      return counts;
    },
  });
}

export function useSaved(userId: string | null) {
  return useQuery({
    queryKey: ["saved-ids", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase.from("saved_messages").select("message_id").eq("user_id", userId!);
      return new Set((data ?? []).map((r) => r.message_id));
    },
  });
}

/* ---------------------------------------------------------------------------
 * Group / channel administration + global search
 * ------------------------------------------------------------------------ */

export async function addMembers(conversationId: string, userIds: string[]) {
  if (userIds.length === 0) return;
  const { error } = await supabase
    .from("conversation_members")
    .insert(userIds.map((user_id) => ({ conversation_id: conversationId, user_id, role: "member" })));
  if (error) throw error;
}

export async function removeMember(conversationId: string, userId: string) {
  const { error } = await supabase
    .from("conversation_members")
    .delete()
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function setMemberRole(conversationId: string, userId: string, role: "admin" | "member") {
  const { error } = await supabase
    .from("conversation_members")
    .update({ role })
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function updateConversation(
  conversationId: string,
  patch: { name?: string; description?: string | null },
) {
  const { error } = await supabase.from("conversations").update(patch).eq("id", conversationId);
  if (error) throw error;
}

export type GlobalSearchResult = {
  people: Profile[];
  messages: { message: Message; title: string }[];
};

export function useGlobalSearch(term: string, userId: string | null, summaries: ConversationSummary[]) {
  const clean = term.trim();
  return useQuery({
    queryKey: ["global-search", clean, userId],
    enabled: !!userId && clean.length >= 2,
    queryFn: async (): Promise<GlobalSearchResult> => {
      const [people, messages] = await Promise.all([searchProfiles(clean, userId!), searchMessages(clean)]);
      const titles = new Map(summaries.map((s) => [s.conversation.id, s.title]));
      return {
        people,
        messages: messages
          .filter((m) => titles.has(m.conversation_id))
          .map((message) => ({ message, title: titles.get(message.conversation_id)! })),
      };
    },
  });
}
