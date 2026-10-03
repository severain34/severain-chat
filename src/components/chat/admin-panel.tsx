import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Trash2, Users, Clapperboard, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";

export function useIsAdmin(userId: string | null) {
  return useQuery({
    queryKey: ["is-admin", userId], enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase.rpc("has_role", { _user_id: userId!, _role: "admin" });
      return !!data;
    },
  });
}

async function count(table: "profiles" | "reels" | "conversations") {
  const { count: c } = await supabase.from(table).select("*", { count: "exact", head: true });
  return c ?? 0;
}

export function AdminPanel() {
  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: async () => ({ users: await count("profiles"), reels: await count("reels"), chats: await count("conversations") }) });
  const users = useQuery({ queryKey: ["admin-users"], queryFn: async () => (await supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(100)).data ?? [] });
  const reels = useQuery({ queryKey: ["admin-reels"], queryFn: async () => (await supabase.from("reels").select("*").order("created_at", { ascending: false }).limit(50)).data ?? [] });

  async function removeReel(id: string) {
    const { error } = await supabase.from("reels").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Reel yasibwe");
    void reels.refetch(); void stats.refetch();
  }

  const cards = [
    { label: "Abakoresha", value: stats.data?.users, Icon: Users },
    { label: "Reels", value: stats.data?.reels, Icon: Clapperboard },
    { label: "Ibiganiro", value: stats.data?.chats, Icon: MessageSquare },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary"><ShieldCheck /></span>
        <div><p className="text-xs font-semibold uppercase text-primary">Admin</p><h1 className="font-display text-2xl font-semibold">Admin panel</h1></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(({ label, value, Icon }) => (
          <div key={label} className="rounded-xl border border-border bg-surface p-4">
            <Icon className="h-5 w-5 text-primary" />
            <p className="mt-2 text-3xl font-semibold">{value ?? "…"}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <section className="rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Abakoresha</h2>
        <div className="max-h-96 overflow-y-auto">
          {(users.data ?? []).map((p) => (
            <div key={p.id} className="flex items-center gap-3 border-b border-border px-4 py-2 last:border-0">
              <UserAvatar name={p.display_name} path={p.avatar_url} size={34} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.display_name}</p><p className="truncate text-xs text-muted-foreground">@{p.username}{p.phone ? ` · ${p.phone}` : ""}</p></div>
              <span className="text-[10px] text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Reels za vuba</h2>
        {(reels.data ?? []).map((r) => (
          <div key={r.id} className="flex items-center gap-3 border-b border-border px-4 py-2 last:border-0">
            <Clapperboard className="h-4 w-4 text-muted-foreground" />
            <p className="min-w-0 flex-1 truncate text-sm">{r.caption ?? r.media_kind}</p>
            <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => void removeReel(r.id)}><Trash2 className="text-destructive" /></Button>
          </div>
        ))}
        {(reels.data ?? []).length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Nta reels.</p>}
      </section>
    </div>
  );
}
