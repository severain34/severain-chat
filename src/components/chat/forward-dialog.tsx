import { useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { forwardMessage, useConversations, type Message } from "@/lib/chat";
import { UserAvatar } from "@/components/user-avatar";

export function ForwardDialog({
  message,
  userId,
  onClose,
}: {
  message: Message;
  userId: string;
  onClose: () => void;
}) {
  const { data: conversations } = useConversations(userId);
  const [busy, setBusy] = useState(false);

  async function send(conversationId: string) {
    setBusy(true);
    try {
      await forwardMessage(message, conversationId, userId);
      toast.success("Message forwarded");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not forward");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4 backdrop-blur">
      <div className="surface-panel flex max-h-[70vh] w-full max-w-sm flex-col rounded-2xl">
        <header className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="font-display text-sm font-semibold">Forward to</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {(conversations ?? []).map((row) => (
            <button
              key={row.conversation.id}
              type="button"
              disabled={busy}
              onClick={() => void send(row.conversation.id)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent disabled:opacity-50"
            >
              <UserAvatar name={row.title} path={row.avatarPath} size={36} />
              <span className="truncate text-sm">{row.title}</span>
            </button>
          ))}
          {(conversations ?? []).length === 0 && (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">No chats to forward to.</p>
          )}
        </div>
      </div>
    </div>
  );
}
