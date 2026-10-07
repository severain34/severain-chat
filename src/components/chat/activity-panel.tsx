import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, CheckCheck, Heart, MessageCircle, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { FollowButton } from "@/components/chat/social-people";
import { supabase } from "@/integrations/supabase/client";
import { useActivity } from "@/lib/social";
import { useI18n } from "@/lib/i18n";

export function ActivityPanel({ userId, onOpenReel }: { userId: string; onOpenReel: (id: string) => void }) {
  const { data, isPending, isError, refetch } = useActivity(userId);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { t, language } = useI18n();
  async function markRead(id?: string) {
    let query = supabase.from("activity_notifications").update({ read_at: new Date().toISOString() }).eq("recipient_id", userId).is("read_at", null);
    if (id) query = query.eq("id", id);
    const { error } = await query;
    if (error) toast.error(t("actionFailed")); else void refetch();
  }
  return <div className="mx-auto w-full max-w-3xl px-4 py-6">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5"><h1 className="font-display text-2xl font-semibold">{t("notifications")}</h1><Button size="sm" variant="outline" disabled={!data?.some(row => !row.read_at)} onClick={() => void markRead()}><CheckCheck />{t("markAllRead")}</Button></header>
    <div className="flex gap-2 py-4">{[false, true].map(value => <Button key={String(value)} size="sm" variant={unreadOnly === value ? "secondary" : "ghost"} onClick={() => setUnreadOnly(value)}>{t(value ? "unread" : "all")}</Button>)}</div>
    {isPending && <p className="py-10 text-center text-muted-foreground">{t("loading")}</p>}
    {isError && <Button variant="outline" onClick={() => void refetch()}>{t("retry")}</Button>}
    {data?.filter(row => !unreadOnly || !row.read_at).map(row => {
      const Icon = row.kind === "like" ? Heart : row.kind === "follow" ? UserPlus : MessageCircle;
      return <article key={row.id} className={`flex flex-wrap items-center gap-3 border-b border-border py-4 ${!row.read_at ? "bg-primary/5" : ""}`}>
        <UserAvatar name={row.actor?.display_name ?? t("unknownUser")} path={row.actor?.avatar_url} size={44} />
        <div className="min-w-0 flex-1">
          {row.actor && <Link to="/u/$username" params={{ username: row.actor.username }} className="text-sm font-semibold">@{row.actor.username}</Link>}
          <p className="text-sm"><Icon className="mr-1 inline h-3.5 w-3.5 text-primary" />{t(row.kind === "follow" ? "startedFollowing" : row.kind === "like" ? "likedReel" : "commentedReel")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString(language === "rw" ? "en-GB" : language)}{row.read_at ? ` · ${t("read")}` : ` · ${t("unread")}`}</p>
        </div>
        {row.kind === "follow" && <FollowButton userId={userId} targetId={row.actor_id} />}
        {row.reel_id && <Button size="sm" variant="outline" onClick={() => { void markRead(row.id); if (row.reel_id) onOpenReel(row.reel_id); }}>{t("viewReel")}</Button>}
        {!row.read_at && <Button size="icon" variant="ghost" title={t("markRead")} aria-label={t("markRead")} onClick={() => void markRead(row.id)}><CheckCheck /></Button>}
      </article>;
    })}
    {data?.filter(row => !unreadOnly || !row.read_at).length === 0 && <div className="py-20 text-center text-muted-foreground"><Bell className="mx-auto mb-3 h-8 w-8" /><p>{t("noActivity")}</p></div>}
  </div>;
}