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
