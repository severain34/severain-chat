import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/chat";

export type PeopleKind = "followers" | "following" | "likes" | "received";
export const socialProfileFields = "id, username, display_name, avatar_url" as const;
export type SocialPerson = Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;

export function useFollowing(userId: string) {
  return useQuery({ queryKey: ["social-following", userId], queryFn: async () => {
    const { data, error } = await supabase.from("follows").select("followed_id").eq("follower_id", userId);
    if (error) throw error;
    return (data ?? []).map(row => row.followed_id);
  } });
}

export function useSavedReels(userId: string) {
  return useQuery({ queryKey: ["saved-reels", userId], queryFn: async () => {
    const { data, error } = await supabase.from("saved_reels").select("reel_id").eq("user_id", userId);
    if (error) throw error;
    return (data ?? []).map(row => row.reel_id);
  } });
}

export function usePeople(kind: PeopleKind, targetId: string) {
  return useQuery({ queryKey: ["social-people", kind, targetId], queryFn: async (): Promise<SocialPerson[]> => {
    let ids: string[] = [];
    if (kind === "following" || kind === "followers") {
      const { data, error } = await supabase.from("follows").select("follower_id, followed_id")
        .eq(kind === "followers" ? "followed_id" : "follower_id", targetId).limit(500);
      if (error) throw error;
      ids = (data ?? []).map(row => kind === "followers" ? row.follower_id : row.followed_id);
    } else {
      let reelIds = [targetId];
      if (kind === "received") {
        const { data, error } = await supabase.from("reels").select("id").eq("author_id", targetId);
        if (error) throw error;
        reelIds = (data ?? []).map(row => row.id);
      }
      if (!reelIds.length) return [];
      const { data, error } = await supabase.from("reel_likes").select("user_id").in("reel_id", reelIds).limit(500);
      if (error) throw error;
      ids = [...new Set((data ?? []).map(row => row.user_id))];
    }
    if (!ids.length) return [];
    const { data, error } = await supabase.from("profiles").select(socialProfileFields).in("id", ids);
    if (error) throw error;
    return data ?? [];
  } });
}

export function useActivity(userId: string) {
  return useQuery({ queryKey: ["activity", userId], refetchInterval: 20000, queryFn: async () => {
    const { data, error } = await supabase.from("activity_notifications")
      .select("*").eq("recipient_id", userId).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    const ids = [...new Set((data ?? []).map(row => row.actor_id))];
    const { data: profiles, error: profileError } = ids.length
      ? await supabase.from("profiles").select(socialProfileFields).in("id", ids)
      : { data: [], error: null };
    if (profileError) throw profileError;
    const people = new Map((profiles ?? []).map(person => [person.id, person]));
    return (data ?? []).map(row => ({ ...row, actor: people.get(row.actor_id) ?? null }));
  } });
}

export function useSocialRealtime(userId: string) {
  const cache = useQueryClient();
  useEffect(() => {
    const channel = supabase.channel(`social-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "activity_notifications", filter: `recipient_id=eq.${userId}` }, () => {
        void cache.invalidateQueries({ queryKey: ["activity", userId] });
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, cache]);
}

export async function setFollowing(userId: string, targetId: string, following: boolean) {
  const result = following
    ? await supabase.from("follows").delete().eq("follower_id", userId).eq("followed_id", targetId)
    : await supabase.from("follows").insert({ follower_id: userId, followed_id: targetId });
  if (result.error) throw result.error;
}