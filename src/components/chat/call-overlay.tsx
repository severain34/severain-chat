import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCalls } from "@/lib/calls";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

function Media({ stream, muted, className }: { stream: MediaStream | null; muted?: boolean; className: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

export function CallOverlay({ userId }: { userId: string }) {
  const { active, busy, mediaError, clearMediaError, accept, hangup, toggleMute, toggleCamera } = useCalls();
  const { t } = useI18n();
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const otherId = active ? (active.call.caller_id === userId ? active.call.callee_id : active.call.caller_id) : null;
  const { data: other } = useQuery({
    queryKey: ["profile", otherId],
    enabled: !!otherId,
    queryFn: async () => {
      if (!otherId) return null;
      return (await supabase.from("profiles").select("*").eq("id", otherId).single()).data;
    },
  });

  useEffect(() => {
    setMuted(false);
    setCamOff(false);
    setSeconds(0);
  }, [active?.call.id]);
  useEffect(() => {
    if (active?.phase !== "live") return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [active?.phase]);

  // Ringtone while ringing.
  useEffect(() => {
    if (active?.phase !== "ringing") return;
    const ctx = new AudioContext();
    const beep = () => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = active.role === "callee" ? 660 : 440;
      g.gain.value = 0.05;
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.4);
    };
    beep();
    const t = window.setInterval(beep, 1500);
    return () => {
      window.clearInterval(t);
      void ctx.close();
    };
  }, [active?.phase, active?.role]);

  if (!active) return mediaError ? (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/95 p-5">
      <div role="alert" className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface p-6">
        <VideoOff className="h-8 w-8 text-destructive" />
        <p className="text-sm leading-6">{mediaError}</p>
        <Button onClick={clearMediaError}>{t("back")}</Button>
      </div>
    </div>
  ) : null;
  const video = active.call.kind === "video";
  const status =
    active.phase === "live"
      ? `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
      : active.phase === "connecting"
        ? t("connectingCall")
        : active.role === "callee"
          ? `${t("incomingCall")} · ${video ? t("videoCall") : t("voiceCall")}`
          : t("ringingCall");

  return (
    <div role="dialog" aria-label={video ? t("videoCall") : t("voiceCall")} className="fixed inset-0 z-[60] flex flex-col items-center justify-between overflow-y-auto bg-background/95 p-5 backdrop-blur">
      {video && active.remote ? (
        <Media stream={active.remote} className="absolute inset-0 h-full w-full bg-media-stage object-contain" />
      ) : (
        !video && <Media stream={active.remote} className="hidden" />
      )}
      {video && active.local && (
        <Media stream={active.local} muted className="absolute right-4 top-4 z-10 h-28 w-20 rounded-lg object-cover shadow-lg sm:h-40 sm:w-28" />
      )}

      <div className="relative z-10 mt-4 flex max-w-md flex-col items-center gap-3 rounded-lg bg-background/85 px-5 py-4 text-center sm:mt-12">
        {(!video || !active.remote) && <UserAvatar name={other?.display_name ?? "…"} path={other?.avatar_url} size={80} />}
        <h2 className="max-w-full break-words font-display text-xl font-semibold">{other?.display_name ?? "…"}</h2>
        <p className="text-sm text-muted-foreground">{status}</p>
        {mediaError && <p role="alert" className="text-sm leading-5 text-destructive">{mediaError}</p>}
      </div>

      <div className="relative z-10 mb-3 mt-6 flex flex-wrap items-center justify-center gap-3 rounded-lg bg-background/85 p-4">
        {active.role === "callee" && active.phase === "ringing" ? (
          <>
            <Button variant="destructive" aria-label={t("declineCall")} onClick={() => void hangup()} className="h-12">
              <PhoneOff className="h-6 w-6" />
              {t("declineCall")}
            </Button>
            <Button disabled={busy} aria-label={t("acceptCall")} onClick={() => void accept()} className="h-12">
              {video ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
              {busy ? t("connectingCall") : t("acceptCall")}
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" size="icon" disabled={!active.local} aria-label={muted ? t("unmute") : t("mute")} title={muted ? t("unmute") : t("mute")} onClick={() => setMuted(toggleMute())} className="h-12 w-12 rounded-full">
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </Button>
            {video && (
              <Button variant="outline" size="icon" disabled={!active.local} aria-label={camOff ? "Camera on" : "Camera off"} title={camOff ? "Camera on" : "Camera off"} onClick={() => setCamOff(toggleCamera())} className="h-12 w-12 rounded-full">
                {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </Button>
            )}
            <Button variant="destructive" aria-label={t("endCall")} onClick={() => void hangup()} className="h-12">
              <PhoneOff className="h-6 w-6" />
              {t("endCall")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
