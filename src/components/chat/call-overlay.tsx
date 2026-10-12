import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCalls } from "@/lib/calls";
import { UserAvatar } from "@/components/user-avatar";

function Media({ stream, muted, className }: { stream: MediaStream | null; muted?: boolean; className: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

export function CallOverlay({ userId }: { userId: string }) {
  const { active, accept, hangup, toggleMute, toggleCamera } = useCalls();
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const otherId = active ? (active.call.caller_id === userId ? active.call.callee_id : active.call.caller_id) : null;
  const { data: other } = useQuery({
    queryKey: ["profile", otherId],
    enabled: !!otherId,
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", otherId!).single()).data,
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

  if (!active) return null;
  const video = active.call.kind === "video";
  const status =
    active.phase === "live"
      ? `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
      : active.phase === "connecting"
        ? "Connecting…"
        : active.role === "callee"
          ? `Incoming ${video ? "video" : "voice"} call`
          : "Ringing…";

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-between bg-background/95 p-8 backdrop-blur">
      {video && active.remote ? (
        <Media stream={active.remote} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        !video && <Media stream={active.remote} className="hidden" />
      )}
      {video && active.local && (
        <Media stream={active.local} muted className="absolute right-4 top-4 z-10 h-40 w-28 rounded-xl object-cover shadow-lg" />
      )}

      <div className="relative z-10 mt-12 flex flex-col items-center gap-3 text-center">
        <UserAvatar name={other?.display_name ?? "…"} path={other?.avatar_url} size={112} />
        <h2 className="font-display text-2xl font-semibold">{other?.display_name ?? "…"}</h2>
        <p className="text-sm text-muted-foreground">{status}</p>
      </div>

      <div className="relative z-10 mb-8 flex items-center gap-5">
        {active.role === "callee" && active.phase === "ringing" ? (
          <>
            <button type="button" aria-label="Decline" onClick={() => void hangup()} className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive text-destructive-foreground">
              <PhoneOff className="h-6 w-6" />
            </button>
            <button type="button" aria-label="Answer" onClick={() => void accept()} className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground">
              {video ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
            </button>
          </>
        ) : (
          <>
            <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(toggleMute())} className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface">
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            {video && (
              <button type="button" aria-label={camOff ? "Camera on" : "Camera off"} onClick={() => setCamOff(toggleCamera())} className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface">
                {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </button>
            )}
            <button type="button" aria-label="End call" onClick={() => void hangup()} className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive text-destructive-foreground">
              <PhoneOff className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
