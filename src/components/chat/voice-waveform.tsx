import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { formatDuration } from "@/lib/media";

function bars(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return Array.from({ length: 32 }, (_, i) => {
    hash = (hash * 1103515245 + 12345) >>> 0;
    return 22 + ((hash >>> (i % 8)) % 78);
  });
}

export function VoiceWaveform({ url, id, durationMs }: { url: string | null; id: string; durationMs: number | null }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const heights = bars(id);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    const onEnd = () => {
      setPlaying(false);
      setProgress(0);
    };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
    };
  }, [url]);

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      void audio.play();
      setPlaying(true);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {url && <audio ref={audioRef} src={url} preload="metadata" className="hidden" />}
      <button
        type="button"
        onClick={toggle}
        disabled={!url}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-current/15 disabled:opacity-40"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
      <div className="flex h-8 min-w-[132px] items-center gap-[2px]">
        {heights.map((height, index) => (
          <span
            key={index}
            style={{ height: `${height}%` }}
            className={`w-[3px] rounded-full ${index / heights.length <= progress ? "bg-current" : "bg-current/30"}`}
          />
        ))}
      </div>
      <span className="shrink-0 text-xs opacity-70">{formatDuration(durationMs)}</span>
    </div>
  );
}
