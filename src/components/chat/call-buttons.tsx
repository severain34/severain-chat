import { Phone, Video } from "lucide-react";
import { useCalls } from "@/lib/calls";

export function CallButtons({ otherId, conversationId }: { otherId: string; conversationId: string }) {
  const { startCall } = useCalls();
  const cls =
    "flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";
  return (
    <>
      <button type="button" aria-label="Video call" className={cls} onClick={() => void startCall(otherId, conversationId, "video")}>
        <Video className="h-5 w-5" />
      </button>
      <button type="button" aria-label="Voice call" className={cls} onClick={() => void startCall(otherId, conversationId, "voice")}>
        <Phone className="h-5 w-5" />
      </button>
    </>
  );
}
