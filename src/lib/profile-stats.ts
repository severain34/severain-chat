import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Likes received on all reels authored by a user. */
export function useLikesReceived(profileId: string | null) {
  return useQuery({
    queryKey: ["likes-received", profileId], enabled: !!profileId,
    queryFn: async () => {
      if (!profileId) return { likes: 0, reels: 0 };
      const { data: reels, error } = await supabase.from("reels").select("id").eq("author_id", profileId);
      if (error) throw error;
      const ids = (reels ?? []).map((r) => r.id);
      if (!ids.length) return { likes: 0, reels: 0 };
      const { count, error: likeError } = await supabase.from("reel_likes").select("*", { count: "exact", head: true }).in("reel_id", ids);
      if (likeError) throw likeError;
      return { likes: count ?? 0, reels: ids.length };
    },
  });
}
