import { useState } from "react";
import { Heart, ImagePlus, MessageCircle, Send, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { extensionOf, uploadFile } from "@/lib/media";
import { useSignedUrl } from "@/lib/use-signed-url";
import { addReelComment, toggleReelLike, useReels, type ReelFeedItem } from "@/lib/reels";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { Link } from "@tanstack/react-router";

function ReelMedia({ item }: { item: ReelFeedItem }) {
  const url = useSignedUrl("chat-media", item.reel.media_path);
  if (!url) return <div className="flex aspect-[4/5] items-center justify-center bg-muted text-xs text-muted-foreground">Loading…</div>;
  return item.reel.media_kind === "video"
    ? <video src={url} controls playsInline className="max-h-[520px] w-full bg-background object-contain" />
    : <img src={url} alt={item.reel.caption ?? "Reel"} className="max-h-[520px] w-full bg-background object-contain" />;
}

function ReelCard({ item, userId, refresh }: { item: ReelFeedItem; userId: string; refresh: () => void }) {
  const [comment, setComment] = useState("");
  const [showComments, setShowComments] = useState(false);
  const { t } = useI18n();
  const liked = item.likes.some((like) => like.user_id === userId);
  return (
    <article className="overflow-hidden border-b border-border bg-surface sm:rounded-lg sm:border">
      <header className="flex items-center gap-3 p-3">
        <Link to="/u/$username" params={{ username: item.author?.username ?? "user" }} className="flex min-w-0 items-center gap-3">
          <UserAvatar name={item.author?.display_name ?? "User"} path={item.author?.avatar_url} size={38} />
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{item.author?.display_name ?? "User"}</p><p className="text-xs text-muted-foreground">@{item.author?.username ?? "user"} · {new Date(item.reel.created_at).toLocaleDateString()}</p></div>
        </Link>
      </header>
      <ReelMedia item={item} />
      <div className="p-3">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => void toggleReelLike(item.reel.id, userId, liked).then(refresh)} className={liked ? "text-destructive" : ""}>
            <Heart className={liked ? "fill-current" : ""} /> {item.likes.length}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowComments((open) => !open)}><MessageCircle /> {item.comments.length}</Button>
        </div>
        {item.reel.caption && <p className="mt-1 text-sm"><strong>@{item.author?.username}</strong> {item.reel.caption}</p>}
        {showComments && <div className="mt-3 space-y-2 border-t border-border pt-3">
          {item.comments.map((entry) => <p key={entry.id} className="text-sm"><strong>@{entry.author?.username ?? "user"}</strong> {entry.body}</p>)}
          <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (!comment.trim()) return; void addReelComment(item.reel.id, userId, comment).then(() => { setComment(""); refresh(); }); }}>
            <input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} placeholder={t("comments")} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
            <Button type="submit" size="icon" aria-label="Send comment"><Send /></Button>
          </form>
        </div>}
      </div>
    </article>
  );
}

export function ReelsPanel({ userId }: { userId: string }) {
  const { data, refetch } = useReels(userId);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const { t } = useI18n();
  async function publish() {
    if (!file) return;
    setBusy(true);
    try {
      const mediaPath = await uploadFile("chat-media", userId, file, extensionOf(file.name, file.type.startsWith("video/") ? "mp4" : "jpg"));
      const { error } = await supabase.from("reels").insert({ author_id: userId, media_path: mediaPath, media_kind: file.type.startsWith("video/") ? "video" : "image", caption: caption.trim() || null });
      if (error) throw error;
      setFile(null); setCaption(""); void refetch(); toast.success("Reel published");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not publish reel"); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-5 sm:px-6">
    <div><p className="text-xs font-semibold uppercase text-primary">Social</p><h1 className="font-display text-2xl font-semibold">{t("reels")}</h1></div>
    <section className="border-b border-border bg-surface p-3 sm:rounded-lg sm:border">
      <div className="flex items-center gap-2"><ImagePlus className="h-5 w-5 text-primary" /><h2 className="font-display font-semibold">{t("shareReel")}</h2></div>
      <div className="mt-3 flex gap-2">
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"><Upload className="h-4 w-4" />{file ? file.name : "Photo / video"}<input type="file" accept="image/*,video/*" className="hidden" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
        {file && <Button size="icon" variant="ghost" onClick={() => setFile(null)} aria-label="Remove"><X /></Button>}
      </div>
      <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={500} rows={2} placeholder={t("caption")} className="mt-3 w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
      <Button className="mt-2 w-full" disabled={!file || busy} onClick={() => void publish()}>{t("publish")}</Button>
    </section>
    {(data ?? []).map((item) => <ReelCard key={item.reel.id} item={item} userId={userId} refresh={() => void refetch()} />)}
    {(data ?? []).length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("noReels")}</p>}
  </div>;
}