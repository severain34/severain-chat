import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import { useI18n } from "@/lib/i18n";
import { setFollowing, useFollowing, usePeople, type PeopleKind } from "@/lib/social";

export function FollowButton({ userId, targetId }: { userId: string; targetId: string }) {
  const { data: following } = useFollowing(userId);
  const [busy, setBusy] = useState(false);
  const cache = useQueryClient();
  const { t } = useI18n();
  const follows = following?.includes(targetId) ?? false;
  if (targetId === userId) return null;
  return <Button size="sm" variant={follows ? "outline" : "default"} aria-label={t(follows ? "unfollow" : "follow")} title={t(follows ? "unfollow" : "follow")} disabled={busy || !following}
    onClick={async () => {
      setBusy(true);
      cache.setQueryData<string[]>(["social-following", userId], previous => follows ? (previous ?? []).filter(id => id !== targetId) : [...(previous ?? []), targetId]);
      try { await setFollowing(userId, targetId, follows); }
      catch { toast.error(t("actionFailed")); }
      finally {
        setBusy(false);
        for (const key of ["social-following", "social-people", "follows"]) void cache.invalidateQueries({ queryKey: [key] });
      }
    }}>
    {follows ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
    {follows ? t("unfollow") : t("follow")}
  </Button>;
}

export function PeopleDialog({ kind, targetId, userId, onClose }: { kind: PeopleKind; targetId: string; userId: string; onClose: () => void }) {
  const { data, isPending, isError, refetch } = usePeople(kind, targetId);
  const [term, setTerm] = useState("");
  const { t } = useI18n();
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-w-md">
    <DialogTitle>{t(kind === "received" ? "likes" : kind)}</DialogTitle>
    <DialogDescription className="sr-only">{t("people")}</DialogDescription>
    <input aria-label={t("searchPeople")} placeholder={t("searchPeople")} value={term} onChange={event => setTerm(event.target.value)} className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" />
    <div className="max-h-[55dvh] space-y-3 overflow-y-auto">
      {isPending && <p className="py-6 text-center text-muted-foreground">{t("loading")}</p>}
      {isError && <Button variant="outline" onClick={() => void refetch()}>{t("retry")}</Button>}
      {data?.filter(person => `${person.username} ${person.display_name}`.toLowerCase().includes(term.toLowerCase())).map(person => <div key={person.id} className="flex items-center gap-3">
        <Link to="/u/$username" params={{ username: person.username }} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3">
          <UserAvatar name={person.display_name} path={person.avatar_url} size={40} />
          <span className="min-w-0"><strong className="block truncate text-sm">@{person.username}</strong><span className="block truncate text-xs text-muted-foreground">{person.display_name}</span></span>
        </Link><FollowButton userId={userId} targetId={person.id} />
      </div>)}
      {data?.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t("noPeople")}</p>}
    </div>
  </DialogContent></Dialog>;
}