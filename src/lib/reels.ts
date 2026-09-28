import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Reel = Tables<"reels">;
export type ReelComment = Tables<"reel_comments">;
export type ReelFeedItem = {
  reel: Reel;
  author: Tables<"profiles"> | null;
  likes: Tables<"reel_likes">[];
  comments: (ReelComment & { author: Tables<"profiles"> | null })[];
};

export function useReels(userId: string | null) {
  return useQuery({
    queryKey: ["reels", userId], enabled: !!userId,
    queryFn: async (): Promise<ReelFeedItem[]> => {
      const { data: reels, error } = await supabase.from("reels").select("*").order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      if (!reels?.length) return [];
      const ids = reels.map((reel) => reel.id);
      const authorIds = [...new Set(reels.map((reel) => reel.author_id))];
      const [{ data: profiles }, { data: likes }, { data: comments }] = await Promise.all([
        supabase.from("profiles").select("*").in("id", authorIds),
        supabase.from("reel_likes").select("*").in("reel_id", ids),
        supabase.from("reel_comments").select("*").in("reel_id", ids).order("created_at", { ascending: true }),
      ]);
      const commentUsers = [...new Set((comments ?? []).map((comment) => comment.user_id))];
      const { data: commentProfiles } = commentUsers.length
        ? await supabase.from("profiles").select("*").in("id", commentUsers)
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