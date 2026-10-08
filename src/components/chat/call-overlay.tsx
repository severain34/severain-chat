import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCalls } from "@/lib/calls";
import { UserAvatar } from "@/components/user-avatar";

function Media({ stream, muted, className }: { stream: MediaStream | null; muted?: boolean; className: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  
  useEffect(() => {
    if (!ref.current) return;
    
    // Only set srcObject if it's different to avoid flickering
    if (ref.current.srcObject !== stream) {
      ref.current.srcObject = stream;
    }
    
    // Ensure video plays if stream is present
    if (stream && ref.current.paused) {
      ref.current.play().catch(err => console.error("Error playing video:", err));
    }
  }, [stream]);

  return (
    <video 
      ref={ref} 
      autoPlay 
      playsInline 
      muted={muted} 
      className={className}
      onCanPlay={(e) => (e.target as HTMLVideoElement).play().catch(() => {})}
    />
  );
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
    if (active) {
      setMuted(false);
      setCamOff(false);
      setSeconds(0);
    }
  }, [active?.call.id]);

  useEffect(() => {
    if (active?.phase !== "live") return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [active?.phase]);

  // Ringtone while ringing.
  useEffect(() => {
    if (active?.phase !== "ringing") return;
    
    let audioCtx: AudioContext | null = null;
    let interval: number | null = null;

    const startRinging = () => {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      const beep = () => {
        if (!audioCtx) return;
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.frequency.value = active.role === "callee" ? 660 : 440;
        g.gain.value = 0.05;
        o.connect(g).connect(audioCtx.destination);
        o.start();
        o.stop(audioCtx.currentTime + 0.4);
      };
      
      beep();
      interval = window.setInterval(beep, 1500);
    };

    startRinging();

    return () => {
      if (interval) window.clearInterval(interval);
      if (audioCtx) void audioCtx.close();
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
      {/* Remote Video */}
      {video && active.remote ? (
        <Media stream={active.remote} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        !video && active.remote && <Media stream={active.remote} className="hidden" />
      )}
      
      {/* Local Video Overlay */}
      {video && active.local && (
        <Media 
          stream={active.local} 
          muted 
          className="absolute right-4 top-4 z-10 h-40 w-28 rounded-xl object-cover shadow-lg border-2 border-primary/20" 
        />
      )}

      <div className="relative z-10 mt-12 flex flex-col items-center gap-3 text-center">
        <UserAvatar name={other?.display_name ?? "…"} path={other?.avatar_url} size={112} />
        <h2 className="font-display text-2xl font-semibold">{other?.display_name ?? "…"}</h2>
        <p className="text-sm text-muted-foreground font-medium">{status}</p>
      </div>

      <div className="relative z-10 mb-8 flex items-center gap-5">
        {active.role === "callee" && active.phase === "ringing" ? (
          <>
            <button 
              type="button" 
              aria-label="Decline" 
              onClick={() => void hangup()} 
              className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors shadow-lg"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
            <button 
              type="button" 
              aria-label="Answer" 
              onClick={() => void accept()} 
              className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-lg animate-pulse"
            >
              {video ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
            </button>
          </>
        ) : (
          <>
            <button 
              type="button" 
              aria-label={muted ? "Unmute" : "Mute"} 
              onClick={() => setMuted(toggleMute())} 
              className={`flex h-14 w-14 items-center justify-center rounded-full border border-border transition-colors ${muted ? 'bg-destructive/10 text-destructive' : 'bg-surface'}`}
            >
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            {video && (
              <button 
                type="button" 
                aria-label={camOff ? "Camera on" : "Camera off"} 
                onClick={() => setCamOff(toggleCamera())} 
                className={`flex h-14 w-14 items-center justify-center rounded-full border border-border transition-colors ${camOff ? 'bg-destructive/10 text-destructive' : 'bg-surface'}`}
              >
                {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </button>
            )}
            <button 
              type="button" 
              aria-label="End call" 
              onClick={() => void hangup()} 
              className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors shadow-lg"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
