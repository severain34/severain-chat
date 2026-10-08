import { useInfiniteQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Reel = Tables<"reels">;
export type ReelComment = Tables<"reel_comments">;
export type ReelFeedItem = {
  reel: Reel;
  author: Pick<Tables<"profiles">, "id" | "username" | "display_name" | "avatar_url"> | null;
  likes: Tables<"reel_likes">[];
  comments: (ReelComment & { author: Pick<Tables<"profiles">, "id" | "username" | "display_name" | "avatar_url"> | null })[];
};

export type ReelFilter = "all" | "following" | "liked" | "saved";

export function useReels(userId: string | null, filter: ReelFilter = "all", authorId?: string, reelId?: string) {
  return useInfiniteQuery({
    queryKey: ["reels", userId, filter, authorId, reelId], enabled: !!userId,
    initialPageParam: 0,
    getNextPageParam: (lastPage: ReelFeedItem[], pages: ReelFeedItem[][]) => lastPage.length === 8 ? pages.length * 8 : undefined,
    queryFn: async ({ pageParam }): Promise<ReelFeedItem[]> => {
      let query = supabase.from("reels").select("*");
      if (filter === "following" && userId) {
        const { data: following } = await supabase.from("follows").select("followed_id").eq("follower_id", userId);
        query = query.in("author_id", (following ?? []).map(f => f.followed_id));
      } else if (filter === "liked" && userId) {
        const { data: liked } = await supabase.from("reel_likes").select("reel_id").eq("user_id", userId);
        query = query.in("id", (liked ?? []).map(l => l.reel_id));
      } else if (filter === "saved" && userId) {
        const { data: saved } = await supabase.from("saved_reels").select("reel_id").eq("user_id", userId);
        query = query.in("id", (saved ?? []).map(s => s.reel_id));
      }
      query = query.order("created_at", { ascending: false }).order("id", { ascending: false }).range(pageParam, pageParam + 7);
      if (authorId) query = query.eq("author_id", authorId);
      if (reelId) query = query.eq("id", reelId);
      const { data: reels, error } = await query;
      if (error) throw error;
      if (!reels?.length) return [];
      const ids = reels.map((reel) => reel.id);
      const authorIds = [...new Set(reels.map((reel) => reel.author_id))];
      const [profileResult, likeResult, commentResult] = await Promise.all([
        supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", authorIds),
        supabase.from("reel_likes").select("*").in("reel_id", ids),
        supabase.from("reel_comments").select("*").in("reel_id", ids).order("created_at", { ascending: true }),
      ]);
      for (const result of [profileResult, likeResult, commentResult]) if (result.error) throw result.error;
      const profiles = profileResult.data; const likes = likeResult.data; const comments = commentResult.data;
      const commentUsers = [...new Set((comments ?? []).map((comment) => comment.user_id))];
      const { data: commentProfiles } = commentUsers.length
        ? await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", commentUsers)
        : { data: [] };
      const profileMap = new Map([...(profiles ?? []), ...(commentProfiles ?? [])].map((profile) => [profile.id, profile]));
      return reels.map((reel) => ({
        reel, author: profileMap.get(reel.author_id) ?? null,
        likes: (likes ?? []).filter((like) => like.reel_id === reel.id),
        comments: (comments ?? []).filter((comment) => comment.reel_id === reel.id).map((comment) => ({ ...comment, author: profileMap.get(comment.user_id) ?? null })),
      }));
    },
  });
}

export async function toggleReelLike(reelId: string, userId: string, liked: boolean) {
  const result = liked
    ? await supabase.from("reel_likes").delete().eq("reel_id", reelId).eq("user_id", userId)
    : await supabase.from("reel_likes").insert({ reel_id: reelId, user_id: userId });
  if (result.error) throw result.error;
}

export async function addReelComment(reelId: string, userId: string, body: string) {
  const { error } = await supabase.from("reel_comments").insert({ reel_id: reelId, user_id: userId, body: body.trim() });
  if (error) throw error;
}