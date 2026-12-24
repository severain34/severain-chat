import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Archive, Bell, BellOff, Info, MoreVertical, Pin, PinOff, Search, Timer } from "lucide-react";
import { setDisappearing, setMemberFlags, type Conversation, type Member } from "@/lib/chat";

const TIMERS = [
  { label: "Off", value: 0 },
  { label: "1 hour", value: 3600 },
  { label: "1 day", value: 86400 },
  { label: "1 week", value: 604800 },
];

const itemClass = "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left font-medium text-popover-foreground transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none";
const iconClass = "h-5 w-5 shrink-0 text-muted-foreground";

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
  const rootRef = useRef<HTMLDivElement>(null);
  const muted = !!membership?.muted_until && new Date(membership.muted_until) > new Date();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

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
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Chat options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MoreVertical className="h-5 w-5" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Chat options"
          className="absolute right-0 top-11 z-40 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-popover p-2 text-sm text-popover-foreground shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onInfo();
              setOpen(false);
            }}
            className={itemClass}
          >
            <Info className={iconClass} />
            <span>{conversation.type === "direct" ? "Chat info" : "Group info"}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSearch();
              setOpen(false);
            }}
            className={itemClass}
          >
            <Search className={iconClass} />
            <span>Search</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() =>
              void run(
                () => setMemberFlags(conversation.id, userId, { pinned: !membership?.pinned }),
                membership?.pinned ? "Chat unpinned" : "Chat pinned",
              )
            }
            className={itemClass}
          >
            {membership?.pinned ? <PinOff className={iconClass} /> : <Pin className={iconClass} />}
            <span>{membership?.pinned ? "Unpin chat" : "Pin chat"}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() =>
              void run(
                () =>
                  setMemberFlags(conversation.id, userId, {
                    muted_until: muted ? null : new Date(Date.now() + 8 * 3600_000).toISOString(),
                  }),
                muted ? "Notifications on" : "Muted for 8 hours",
              )
            }
            className={itemClass}
          >
            {muted ? <Bell className={iconClass} /> : <BellOff className={iconClass} />}
            <span>{muted ? "Unmute notifications" : "Mute notifications"}</span>
            {!muted && <span className="ml-auto text-xs font-normal text-muted-foreground">8 hours</span>}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() =>
              void run(
                () => setMemberFlags(conversation.id, userId, { archived: !membership?.archived }),
                membership?.archived ? "Chat unarchived" : "Chat archived",
              )
            }
            className={itemClass}
          >
            <Archive className={iconClass} />
            <span>{membership?.archived ? "Unarchive chat" : "Archive chat"}</span>
          </button>

          <div className="mx-2 my-2 border-t border-border" />
          <div className="px-3 pb-2 pt-1">
            <span className="flex items-center gap-3 font-medium">
              <Timer className={iconClass} /> Disappearing messages
            </span>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {TIMERS.map((timer) => (
                <button
                  key={timer.value}
                  type="button"
                  onClick={() => void run(() => setDisappearing(conversation.id, timer.value), "Timer updated")}
                  className={`rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                    conversation.disappearing_seconds === timer.value
                      ? "bg-primary/15 text-primary"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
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
