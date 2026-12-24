import { Phone, Video } from "lucide-react";
import { useCalls } from "@/lib/calls";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function CallButtons({ otherId, conversationId }: { otherId: string; conversationId: string }) {
  const { startCall, busy, active } = useCalls();
  const { t } = useI18n();
  const cls =
    "flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";
  return (
    <>
      <Button variant="ghost" size="icon" disabled={busy || !!active} title={t("videoCall")} aria-label={t("videoCall")} className={cls} onClick={() => void startCall(otherId, conversationId, "video")}>
        <Video className="h-5 w-5" />
      </Button>
      <Button variant="ghost" size="icon" disabled={busy || !!active} title={t("voiceCall")} aria-label={t("voiceCall")} className={cls} onClick={() => void startCall(otherId, conversationId, "voice")}>
        <Phone className="h-5 w-5" />
      </Button>
    </>
  );
}
