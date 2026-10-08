import { useEffect, useRef, useState } from "react";
import { Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSignedUrl } from "@/lib/use-signed-url";
import { useI18n } from "@/lib/i18n";
import type { ReelFeedItem } from "@/lib/reels";

export function ReelPlayer({ item, onDoubleLike, activeReelId, onBecomeActive, pausedByModal }: { item: ReelFeedItem; onDoubleLike: () => void; activeReelId?: string | null; onBecomeActive: () => void; pausedByModal?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [active, setActive] = useState(false);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = useSignedUrl("chat-media", near ? item.reel.media_path : null);
  const { t } = useI18n();
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const preload = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) setNear(true); }, { rootMargin: "300px" });
    const playback = new IntersectionObserver(entries => {
      const isIntersecting = entries[0]?.isIntersecting ?? false;
      setActive(isIntersecting);
      if (isIntersecting) onBecomeActive();
    }, { threshold: 0.65 });
    preload.observe(element); playback.observe(element);
    return () => { preload.disconnect(); playback.disconnect(); };
  }, []);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const shouldPlay = active && !paused && !pausedByModal && document.visibilityState === "visible" && (!activeReelId || activeReelId === item.reel.id);
    if (shouldPlay) void element.play().catch(() => setPaused(true));
    else element.pause();
    const visibility = () => {
      const shouldPlayNow = active && !paused && !pausedByModal && !document.hidden && (!activeReelId || activeReelId === item.reel.id);
      if (!shouldPlayNow) element.pause(); else void element.play().catch(() => setPaused(true));
    };
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [active, paused, url, activeReelId, pausedByModal]);
  return <div ref={container} className="reel-media relative overflow-hidden rounded-lg bg-media-stage" onDoubleClick={onDoubleLike}>
    {!url && <div className="flex h-full items-center justify-center text-sm text-media-ink">{t("loading")}</div>}
    {failed && <div className="absolute inset-0 z-10 flex items-center justify-center bg-media-stage text-sm text-media-ink">{t("reelUnavailable")}</div>}
    {url && (item.reel.media_kind === "video"
      ? <video ref={video} src={url} playsInline loop muted={muted} preload="metadata" onError={() => setFailed(true)} className="h-full w-full object-contain" />
      : <img src={url} alt={item.reel.caption ?? t("reels")} decoding="async" onError={() => setFailed(true)} className="h-full w-full object-contain" />)}
    {item.reel.media_kind === "video" && <>
      <Button variant="ghost" className="absolute inset-0 h-full w-full rounded-none text-media-ink hover:bg-transparent" aria-label={t(paused ? "play" : "pause")} onClick={() => setPaused(value => !value)}>{paused && <Play className="h-14 w-14 fill-current" />}</Button>
      <Button variant="secondary" size="icon" className="absolute right-3 top-3 z-10 bg-media-control text-media-ink" aria-label={t(muted ? "unmute" : "mute")} title={t(muted ? "unmute" : "mute")} onClick={() => setMuted(value => !value)}>{muted ? <VolumeX /> : <Volume2 />}</Button>
    </>}
  </div>;
}