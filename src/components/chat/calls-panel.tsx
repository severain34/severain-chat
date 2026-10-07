import { PhoneIncoming, PhoneMissed, PhoneOutgoing, Phone, Video } from "lucide-react";
import { useCallHistory, useCalls } from "@/lib/calls";
import { UserAvatar } from "@/components/user-avatar";
import { BrandLogo } from "@/components/brand-logo";

export function CallsPanel({ userId }: { userId: string }) {
  const { data } = useCallHistory(userId);
  const { startCall } = useCalls();
  if (!data?.length) return <p className="px-4 py-8 text-center text-sm text-muted-foreground">No calls yet.</p>;
  return (
    <div className="space-y-1 p-2">
      {data.map(({ call, other }) => {
        const outgoing = call.caller_id === userId;
        const missed = call.status === "missed" || call.status === "declined";
        const Icon = missed ? PhoneMissed : outgoing ? PhoneOutgoing : PhoneIncoming;
        const otherId = outgoing ? call.callee_id : call.caller_id;
        return (
          <div key={call.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-accent">
            <UserAvatar name={other?.display_name ?? "?"} path={other?.avatar_url} size={40} />
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-medium ${missed ? "text-destructive" : ""}`}>{other?.display_name ?? "Unknown"}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Icon className={`h-3 w-3 ${missed ? "text-destructive" : "text-primary"}`} />
                {new Date(call.created_at).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}
              </p>
            </div>
            <button
              type="button"
              aria-label="Call back"
              onClick={() => void startCall(otherId, call.conversation_id, call.kind as "voice" | "video")}
              className="flex h-9 w-9 items-center justify-center rounded-full text-primary hover:bg-primary/10"
            >
              {call.kind === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function AiPanel() {
  return (
    <section className="flex h-full min-h-0 flex-col bg-background">
      <header className="flex items-center gap-3 border-b border-border px-5 py-3">
        <BrandLogo compact />
        <div><h1 className="font-display text-lg font-semibold">AI Ask</h1><p className="text-xs text-muted-foreground">Ask a question or continue a conversation</p></div>
      </header>
      <iframe
        src="https://severain-ai.vercel.app"
        title="AI Ask"
        className="min-h-0 flex-1 w-full border-0"
        allow="clipboard-write; microphone"
      />
    </section>
  );
}
