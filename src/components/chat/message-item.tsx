import { useState } from "react";
import { Check, CheckCheck, Download, File as FileIcon, Pencil, Reply, SmilePlus, Trash2 } from "lucide-react";
import type { Message, Profile, Reaction } from "@/lib/chat";
import { useSignedUrl } from "@/lib/use-signed-url";
import { formatBytes, formatDuration } from "@/lib/media";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🔥", "🙏", "😮"];

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function Attachment({ message }: { message: Message }) {
  const url = useSignedUrl("chat-media", message.attachment_url);

  if (message.kind === "image") {
    return url ? (
      <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl">
        <img src={url} alt={message.attachment_name ?? "Shared image"} className="max-h-80 w-full object-cover" />
      </a>
    ) : (
      <div className="h-40 w-56 animate-pulse rounded-xl bg-muted" />
    );
  }

  if (message.kind === "voice") {
    return (
      <div className="flex items-center gap-3">
        {url ? (
          <audio controls src={url} className="h-9 max-w-[220px]" />
        ) : (
          <div className="h-9 w-40 animate-pulse rounded-full bg-muted" />
        )}
        <span className="text-xs opacity-70">{formatDuration(message.duration_ms)}</span>
      </div>
    );
  }

  return (
    <a
      href={url ?? undefined}
      target="_blank"
      rel="noreferrer"
      download={message.attachment_name ?? undefined}
      className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/30 px-3 py-2"
    >
      <FileIcon className="h-5 w-5 shrink-0" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{message.attachment_name ?? "Attachment"}</span>
        <span className="block text-xs opacity-70">{formatBytes(message.attachment_size)}</span>
      </span>
      <Download className="ml-2 h-4 w-4 shrink-0 opacity-70" />
    </a>
  );
}

export function MessageItem({
  message,
  sender,
  replyTo,
  reactions,
  mine,
  showAuthor,
  read,
  onReply,
  onEdit,
  onDelete,
  onReact,
}: {
  message: Message;
  sender: Profile | undefined;
  replyTo: Message | undefined;
  reactions: Reaction[];
  mine: boolean;
  showAuthor: boolean;
  read: boolean;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  onReact: (message: Message, emoji: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const deleted = !!message.deleted_at;

  const grouped = reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className={cn("group flex w-full gap-2", mine ? "justify-end" : "justify-start")}>
      {!mine && (
        <div className="w-9 shrink-0 self-end">
          {showAuthor && <UserAvatar name={sender?.display_name ?? "?"} path={sender?.avatar_url} size={32} />}
        </div>
      )}

      <div className={cn("flex max-w-[min(560px,78%)] flex-col gap-1", mine ? "items-end" : "items-start")}>
        {showAuthor && !mine && (
          <span className="px-1 text-xs font-medium text-muted-foreground">{sender?.display_name}</span>
        )}

        <div
          className={cn(
            "relative rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm",
            mine
              ? "rounded-br-sm bg-bubble-out text-bubble-out-foreground"
              : "rounded-bl-sm bg-bubble-in text-bubble-in-foreground",
          )}
        >
          {replyTo && !deleted && (
            <div className="mb-2 border-l-2 border-current/40 pl-2 text-xs opacity-75">
              <span className="line-clamp-2">{replyTo.body || replyTo.attachment_name || "Attachment"}</span>
            </div>
          )}

          {deleted ? (
            <span className="italic opacity-60">This message was deleted</span>
          ) : (
            <div className="space-y-2">
              {message.kind !== "text" && <Attachment message={message} />}
              {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
            </div>
          )}

          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
            {message.edited_at && !deleted && <span>edited</span>}
            <span>{timeOf(message.created_at)}</span>
            {mine && !deleted && (read ? <CheckCheck className="h-3 w-3" /> : <Check className="h-3 w-3" />)}
          </div>
        </div>

        {Object.keys(grouped).length > 0 && (
          <div className="flex flex-wrap gap-1 px-1">
            {Object.entries(grouped).map(([emoji, count]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(message, emoji)}
                className="rounded-full border border-border bg-surface px-2 py-0.5 text-xs"
              >
                {emoji} {count}
              </button>
            ))}
          </div>
        )}

        {!deleted && (
          <div className="flex items-center gap-1 px-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              aria-label="React"
              onClick={() => setPickerOpen((v) => !v)}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <SmilePlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reply"
              onClick={() => onReply(message)}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <Reply className="h-3.5 w-3.5" />
            </button>
            {mine && (
              <>
                {message.kind === "text" && (
                  <button
                    type="button"
                    aria-label="Edit"
                    onClick={() => onEdit(message)}
                    className="rounded-md p-1 text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Delete"
                  onClick={() => onDelete(message)}
                  className="rounded-md p-1 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        )}

        {pickerOpen && (
          <div className="flex gap-1 rounded-full border border-border bg-popover px-2 py-1 shadow-lg">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onReact(message, emoji);
                  setPickerOpen(false);
                }}
                className="text-base transition-transform hover:scale-125"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
