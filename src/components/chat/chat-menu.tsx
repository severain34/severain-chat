import { useState } from "react";
import { toast } from "sonner";
import { Archive, BellOff, Bell, Info, MoreVertical, Pin, PinOff, Search, Timer } from "lucide-react";
import { setDisappearing, setMemberFlags, type Conversation, type Member } from "@/lib/chat";

const TIMERS = [
  { label: "Off", value: 0 },
  { label: "1 hour", value: 3600 },
  { label: "1 day", value: 86400 },
  { label: "1 week", value: 604800 },
];

export function ChatMenu({
  conversation,
  membership,
  userId,
  onSearch,
  onInfo,
  onChanged,
}: {
  conversation: Conversation;
  membership: Member | undefined;
  userId: string;
  onSearch: () => void;
  onInfo: () => void;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const muted = !!membership?.muted_until && new Date(membership.muted_until) > new Date();

  async function run(action: () => Promise<void>, message: string) {
    try {
      await action();
      toast.success(message);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Chat options"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground hover:text-foreground"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-40 w-60 rounded-2xl border border-border bg-popover p-1.5 text-sm shadow-lg">
          <button
            type="button"
            onClick={() => {
              onSearch();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-accent"
          >
            <Search className="h-4 w-4" /> Search in chat
          </button>
          <button
            type="button"
            onClick={() => {
              onInfo();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-accent"
          >
            <Info className="h-4 w-4" /> Chat info
          </button>
          <button
            type="button"
            onClick={() =>
              void run(
                () => setMemberFlags(conversation.id, userId, { pinned: !membership?.pinned }),
                membership?.pinned ? "Chat unpinned" : "Chat pinned",
              )
            }
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-accent"
          >
            {membership?.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
            {membership?.pinned ? "Unpin chat" : "Pin chat"}
          </button>
          <button
            type="button"
            onClick={() =>
              void run(
                () =>
                  setMemberFlags(conversation.id, userId, {
                    muted_until: muted ? null : new Date(Date.now() + 8 * 3600_000).toISOString(),
                  }),
                muted ? "Notifications on" : "Muted for 8 hours",
              )
            }
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-accent"
          >
            {muted ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            {muted ? "Unmute" : "Mute 8 hours"}
          </button>
          <button
            type="button"
            onClick={() =>
              void run(
                () => setMemberFlags(conversation.id, userId, { archived: !membership?.archived }),
                membership?.archived ? "Chat unarchived" : "Chat archived",
              )
            }
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-accent"
          >
            <Archive className="h-4 w-4" /> {membership?.archived ? "Unarchive" : "Archive"}
          </button>

          <div className="mt-1 border-t border-border px-2.5 pb-1 pt-2">
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <Timer className="h-3.5 w-3.5" /> Disappearing messages
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {TIMERS.map((timer) => (
                <button
                  key={timer.value}
                  type="button"
                  onClick={() => void run(() => setDisappearing(conversation.id, timer.value), "Timer updated")}
                  className={`rounded-lg px-2 py-1 text-xs ${
                    conversation.disappearing_seconds === timer.value
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {timer.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
