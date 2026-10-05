import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Likes received on all reels authored by a user. */
export function useLikesReceived(profileId: string | null) {
  return useQuery({
    queryKey: ["likes-received", profileId], enabled: !!profileId,
    queryFn: async () => {
      const { data: reels } = await supabase.from("reels").select("id").eq("author_id", profileId!);
      const ids = (reels ?? []).map((r) => r.id);
      if (!ids.length) return { likes: 0, reels: 0 };
      const { count } = await supabase.from("reel_likes").select("*", { count: "exact", head: true }).in("reel_id", ids);
      return { likes: count ?? 0, reels: ids.length };
    },
  });
}
