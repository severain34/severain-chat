import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bookmark, Eye, EyeOff, Heart, MessageCircle, Plus, Send, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import { ReelPlayer } from "@/components/chat/reel-player";
import { FollowButton, PeopleDialog } from "@/components/chat/social-people";
import { extensionOf, uploadFile } from "@/lib/media";
import { addReelComment, toggleReelLike, useReels, type ReelFeedItem } from "@/lib/reels";
import { useFollowing, useSavedReels } from "@/lib/social";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

function ReelCard({ item, userId, hidden, onHide, activeReelId, onBecomeActive }: { item: ReelFeedItem; userId: string; hidden: boolean; onHide: () => void; activeReelId?: string | null; onBecomeActive: () => void }) {
  const cache = useQueryClient();
  const { t } = useI18n();
  const [comment, setComment] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const serverLiked = item.likes.some(like => like.user_id === userId);
  const [liked, setLiked] = useState(serverLiked);
  const [busy, setBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const { data: saved } = useSavedReels(userId);
  const isSaved = saved?.includes(item.reel.id) ?? false;
  useEffect(() => setLiked(serverLiked), [serverLiked]);
  const count = item.likes.length + Number(liked) - Number(serverLiked);
  async function like(onlyAdd = false) {
    if (busy || (onlyAdd && liked)) return;
    const previous = liked; setLiked(!previous); setBusy(true);
    try { await toggleReelLike(item.reel.id, userId, previous); void cache.invalidateQueries({ queryKey: ["likes-received"] }); }
    catch { setLiked(previous); toast.error(t("actionFailed")); }
    finally { setBusy(false); void cache.invalidateQueries({ queryKey: ["reels"] }); }
  }
  async function save() {
    setSaving(true);
    cache.setQueryData<string[]>(["saved-reels", userId], previous => isSaved ? (previous ?? []).filter(id => id !== item.reel.id) : [...(previous ?? []), item.reel.id]);
    const result = isSaved ? await supabase.from("saved_reels").delete().eq("user_id", userId).eq("reel_id", item.reel.id)
      : await supabase.from("saved_reels").insert({ user_id: userId, reel_id: item.reel.id });
    if (result.error) toast.error(t("actionFailed"));
    setSaving(false); void cache.invalidateQueries({ queryKey: ["saved-reels", userId] });
  }
  return <article className="reel-item mx-auto w-full max-w-[510px] border-b border-border pb-6">
    <header className="flex items-center gap-3 py-3">
      <Link to="/u/$username" params={{ username: item.author?.username ?? "user" }} className="flex min-w-0 flex-1 items-center gap-3">
        <UserAvatar name={item.author?.display_name ?? t("unknownUser")} path={item.author?.avatar_url} size={38} />
        <span className="min-w-0"><strong className="block truncate text-sm">@{item.author?.username ?? "user"}</strong><span className="block truncate text-xs text-muted-foreground">{item.author?.display_name}</span></span>
      </Link>
      <FollowButton userId={userId} targetId={item.reel.author_id} />
      <Button variant="ghost" size="icon" title={t(hidden ? "restore" : "hide")} aria-label={t(hidden ? "restore" : "hide")} onClick={onHide}>{hidden ? <Eye /> : <EyeOff />}</Button>
      {item.reel.author_id === userId && <Button variant="ghost" size="icon" title={t("deleteReel")} aria-label={t("deleteReel")} onClick={async () => {
        if (!window.confirm(t("deleteConfirm"))) return;
        const { error } = await supabase.from("reels").delete().eq("id", item.reel.id).eq("author_id", userId);
        if (error) toast.error(t("actionFailed")); else void cache.invalidateQueries({ queryKey: ["reels"] });
      }}><Trash2 /></Button>}
    </header>
    <div className="flex justify-center"><ReelPlayer item={item} onDoubleLike={() => void like(true)} activeReelId={activeReelId} onBecomeActive={onBecomeActive} pausedByModal={commentsOpen || peopleOpen} /></div>
    <div className="mt-2 flex items-center gap-1">
      <Button variant="ghost" size="icon" aria-label={t("likes")} aria-pressed={liked} disabled={busy} onClick={() => void like()} className={liked ? "text-destructive hover:text-destructive" : ""}><Heart className={liked ? "fill-current" : ""} /></Button>
      <Button variant="ghost" size="icon" aria-label={t("comments")} onClick={() => setCommentsOpen(true)}><MessageCircle /></Button>
      <Button variant="ghost" size="icon" aria-label={t("share")} onClick={async () => {
        const url = `${window.location.origin}/chat?reel=${item.reel.id}`;
        try { if (navigator.share) await navigator.share({ title: "Vuga Rwanda", url }); else { await navigator.clipboard.writeText(url); toast.success(t("linkCopied")); } }
        catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) toast.error(t("actionFailed")); }
      }}><Share2 /></Button>
      <Button variant="ghost" size="icon" className="ml-auto" aria-label={t(isSaved ? "unsaveReel" : "saveReel")} aria-pressed={isSaved} disabled={saving} onClick={() => void save()}><Bookmark className={isSaved ? "fill-current" : ""} /></Button>
    </div>
    <Button variant="ghost" size="sm" className="h-auto justify-start px-1 py-1 font-semibold" onClick={() => setPeopleOpen(true)}>{count} {t("likes")}</Button>
    {item.reel.caption && <p className="mt-1 break-words text-sm"><Link to="/u/$username" params={{ username: item.author?.username ?? "user" }} className="font-semibold">@{item.author?.username}</Link> {item.reel.caption}</p>}
    <Button variant="ghost" size="sm" className="h-auto px-1 py-1 text-muted-foreground" onClick={() => setCommentsOpen(true)}>{t("comments")} ({item.comments.length})</Button>
    <p className="mt-1 text-[11px] text-muted-foreground">{new Date(item.reel.created_at).toLocaleDateString()}</p>
    {peopleOpen && <PeopleDialog kind="likes" targetId={item.reel.id} userId={userId} onClose={() => setPeopleOpen(false)} />}
    <Dialog open={commentsOpen} onOpenChange={setCommentsOpen}><DialogContent className="max-w-md"><DialogTitle>{t("comments")}</DialogTitle><DialogDescription className="sr-only">{item.reel.caption ?? t("reels")}</DialogDescription>
      <div className="max-h-[50dvh] space-y-4 overflow-y-auto">{item.comments.map(entry => <div key={entry.id} className="flex gap-3"><UserAvatar name={entry.author?.display_name ?? t("unknownUser")} path={entry.author?.avatar_url} size={32} /><p className="min-w-0 break-words text-sm"><Link to="/u/$username" params={{ username: entry.author?.username ?? "user" }} className="font-semibold">@{entry.author?.username}</Link> {entry.body}</p></div>)}</div>
      <form className="flex gap-2 border-t border-border pt-3" onSubmit={async event => {
        event.preventDefault(); if (!comment.trim() || commentBusy) return;
        setCommentBusy(true);
        try { await addReelComment(item.reel.id, userId, comment); setComment(""); void cache.invalidateQueries({ queryKey: ["reels"] }); }
        catch { toast.error(t("actionFailed")); } finally { setCommentBusy(false); }
      }}><input aria-label={t("comments")} value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} placeholder={t("comments")} className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm" /><Button size="icon" type="submit" disabled={!comment.trim() || commentBusy} aria-label={t("sendComment")}><Send /></Button></form>
    </DialogContent></Dialog>
  </article>;
}

export function ReelsPanel({ userId, authorId, initialReelId }: { userId: string; authorId?: string; initialReelId?: string }) {
  const [selectedId, setSelectedId] = useState(initialReelId);
  const [filter, setFilter] = useState<"all" | "following" | "liked" | "saved" | "hidden">("all");
  const [activeReelId, setActiveReelId] = useState<string | null>(initialReelId ?? null);
  const { data, isPending, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useReels(userId, filter === "hidden" ? "all" : filter, authorId, selectedId);
  const { data: following } = useFollowing(userId);
  const { data: saved } = useSavedReels(userId);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  
  const [hidden, setHidden] = useState<string[]>([]);
  const { t } = useI18n();
  const cache = useQueryClient();
  useEffect(() => { try { const value: unknown = JSON.parse(localStorage.getItem(`vuga-hidden-reels-${userId}`) ?? "[]"); if (Array.isArray(value)) setHidden(value.filter((id): id is string => typeof id === "string")); } catch { setHidden([]); } }, [userId]);
  useEffect(() => setSelectedId(initialReelId), [initialReelId]);
  useEffect(() => { if (!file) { setPreview(null); return; } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);
  const items = data?.pages.flat() ?? [];
  const visible = items.filter(item => filter === "hidden" ? hidden.includes(item.reel.id) : !hidden.includes(item.reel.id) && (filter === "all" || (filter === "following" && following?.includes(item.reel.author_id)) || (filter === "liked" && item.likes.some(like => like.user_id === userId)) || (filter === "saved" && saved?.includes(item.reel.id))));
  return <div className="mx-auto w-full max-w-3xl px-3 pb-8 sm:px-6">
    <header className="flex items-center justify-between border-b border-border py-5"><h1 className="font-display text-2xl font-semibold">{t("reels")}</h1>{!authorId && <Button size="sm" onClick={() => setUploadOpen(true)}><Plus />{t("newReel")}</Button>}</header>
    <div className="flex gap-1 overflow-x-auto py-3" role="tablist" aria-label={t("reels")}>{(["all", "following", "liked", "saved", "hidden"] as const).map(value => <Button key={value} role="tab" aria-selected={filter === value} size="sm" variant={filter === value ? "secondary" : "ghost"} onClick={() => { setSelectedId(undefined); setActiveReelId(null); setFilter(value); }}>{t(value === "all" ? "forYou" : value === "saved" ? "savedReels" : value)}</Button>)}</div>
    {isPending && <div className="mx-auto h-[60dvh] max-w-sm animate-pulse rounded-lg bg-muted" />}
    {isError && <Button variant="outline" onClick={() => void refetch()}>{t("retry")}</Button>}
    {visible.map(item => <ReelCard key={item.reel.id} item={item} userId={userId} hidden={hidden.includes(item.reel.id)} activeReelId={activeReelId} onBecomeActive={() => setActiveReelId(item.reel.id)} onHide={() => setHidden(previous => { const next = previous.includes(item.reel.id) ? previous.filter(id => id !== item.reel.id) : [...previous, item.reel.id]; localStorage.setItem(`vuga-hidden-reels-${userId}`, JSON.stringify(next)); return next; })} />)}
    {!isPending && !isError && visible.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">{t(selectedId ? "reelUnavailable" : "noMatchingReels")}</p>}
    {hasNextPage && <div className="py-6 text-center"><Button variant="outline" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>{t(isFetchingNextPage ? "loading" : "loadMore")}</Button></div>}
    <Dialog open={uploadOpen} onOpenChange={open => { if (!busy) setUploadOpen(open); }}><DialogContent className="max-w-md"><DialogTitle>{t("shareReel")}</DialogTitle><DialogDescription className="sr-only">{t("chooseMedia")}</DialogDescription>
      <label className="cursor-pointer rounded-md border border-dashed border-border p-4 text-center text-sm">{file?.name ?? t("chooseMedia")}<input type="file" accept="image/*,video/*" className="sr-only" onChange={event => { const chosen = event.target.files?.[0]; if (!chosen) return; if ((!chosen.type.startsWith("image/") && !chosen.type.startsWith("video/")) || chosen.size > 100 * 1024 * 1024) { toast.error(t("uploadLimit")); return; } setFile(chosen); }} /></label>
      {preview && (file?.type.startsWith("video/") ? <video src={preview} controls playsInline className="max-h-60 w-full object-contain" /> : <img src={preview} alt={t("newReel")} className="max-h-60 w-full object-contain" />)}
      <textarea value={caption} onChange={event => setCaption(event.target.value)} maxLength={500} rows={3} aria-label={t("caption")} placeholder={t("caption")} className="w-full rounded-md border border-border bg-surface p-3 text-sm" />
      <Button disabled={!file || busy} onClick={async () => { if (!file) return; setBusy(true); let path: string | null = null; try {
        path = await uploadFile("chat-media", userId, file, extensionOf(file.name, file.type.startsWith("video/") ? "mp4" : "jpg"));
        const { error } = await supabase.from("reels").insert({ author_id: userId, media_path: path, media_kind: file.type.startsWith("video/") ? "video" : "image", caption: caption.trim() || null });
        if (error) throw error; setFile(null); setCaption(""); setUploadOpen(false); setFilter("all"); setSelectedId(undefined); void cache.invalidateQueries({ queryKey: ["reels"] }); toast.success(t("reelPublished"));
      } catch { if (path) void supabase.storage.from("chat-media").remove([path]); toast.error(t("actionFailed")); } finally { setBusy(false); } }}>{t(busy ? "loading" : "publish")}</Button>
    </DialogContent></Dialog>
  </div>;
}
