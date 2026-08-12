import { useState } from "react";
import {
  Check,
  CheckCheck,
  Copy,
  CornerUpRight,

  Download,
  Eye,
  File as FileIcon,
  Pencil,
  Pin,
  Reply,
  SmilePlus,
  Star,
  Timer,
  Trash2,
} from "lucide-react";
import type { Message, Profile, Reaction } from "@/lib/chat";
import { useSignedUrl } from "@/lib/use-signed-url";
import { formatBytes } from "@/lib/media";
import { UserAvatar } from "@/components/user-avatar";
import { VoiceWaveform } from "@/components/chat/voice-waveform";
import { cn } from "@/lib/utils";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🔥", "🙏", "😮"];

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function Attachment({
  message,
  onOpenMedia,
}: {
  message: Message;
  onOpenMedia?: ((message: Message) => void) | undefined;
}) {
  const url = useSignedUrl("chat-media", message.attachment_url);

  if (message.kind === "sticker" || message.kind === "gif") {
    return <span className="block text-5xl leading-none">{message.body ?? "🙂"}</span>;
  }

  if (message.kind === "image" || message.kind === "video") {
    if (!url) return <div className="h-40 w-56 animate-pulse rounded-xl bg-muted" />;
    return (
      <button type="button" onClick={() => onOpenMedia?.(message)} className="block overflow-hidden rounded-xl">
        {message.kind === "video" ? (
          <video src={url} className="max-h-80 w-full rounded-xl object-cover" muted playsInline />
        ) : (
          <img src={url} alt={message.attachment_name ?? "Shared image"} className="max-h-80 w-full object-cover" />
        )}
      </button>
    );
  }

  if (message.kind === "voice") {
    return <VoiceWaveform url={url} id={message.id} durationMs={message.duration_ms} />;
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
  saved,
  views,
  highlight,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPin,
  onSave,
  onForward,
  onOpenMedia,
  onJumpTo,
}: {
  message: Message;
  sender: Profile | undefined;
  replyTo: Message | undefined;
  reactions: Reaction[];
  mine: boolean;
  showAuthor: boolean;
  read: boolean;
  saved: boolean;
  views?: number | undefined;
  highlight?: boolean | undefined;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  onReact: (message: Message, emoji: string) => void;
  onPin: (message: Message) => void;
  onSave: (message: Message) => void;
  onForward: (message: Message) => void;
  onOpenMedia?: ((message: Message) => void) | undefined;
  onJumpTo?: ((messageId: string) => void) | undefined;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const deleted = !!message.deleted_at;

  const grouped = reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});


  return (
    <div id={`message-${message.id}`} className={cn("group flex w-full gap-2", mine ? "justify-end" : "justify-start")}>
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
            "relative rounded-lg px-2.5 py-1.5 text-sm leading-relaxed shadow-sm transition-shadow",
            mine ? "bg-bubble-out text-bubble-out-foreground" : "bg-bubble-in text-bubble-in-foreground",
            showAuthor && "before:absolute before:top-0 before:h-3 before:w-3 before:content-['']",
            showAuthor &&
              (mine
                ? "rounded-tr-none before:-right-2 before:[background:linear-gradient(225deg,var(--bubble-out)_50%,transparent_50%)]"
                : "rounded-tl-none before:-left-2 before:[background:linear-gradient(135deg,var(--bubble-in)_50%,transparent_50%)]"),
            highlight && "ring-2 ring-primary",
          )}
        >


          {message.forwarded_from && !deleted && (
            <div className="mb-1 flex items-center gap-1 text-[11px] italic opacity-70">
              <CornerUpRight className="h-3 w-3" /> Forwarded
            </div>
          )}

          {replyTo && !deleted && (
            <button
              type="button"
              onClick={() => onJumpTo?.(replyTo.id)}
              className="mb-2 block w-full border-l-2 border-current/40 pl-2 text-left text-xs opacity-75 hover:opacity-100"
            >
              <span className="line-clamp-2">{replyTo.body || replyTo.attachment_name || "Attachment"}</span>
            </button>
          )}


          {deleted ? (
            <span className="italic opacity-60">This message was deleted</span>
          ) : (
            <div className="space-y-2">
              {message.kind !== "text" && <Attachment message={message} onOpenMedia={onOpenMedia} />}
              {message.body && message.kind !== "sticker" && message.kind !== "gif" && (
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
              )}
            </div>
          )}

          <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] opacity-70">
            {message.pinned_at && <Pin className="h-3 w-3" />}
            {saved && <Star className="h-3 w-3 fill-current" />}
            {message.expires_at && <Timer className="h-3 w-3" />}
            {typeof views === "number" && views > 0 && (
              <span className="flex items-center gap-0.5">
                <Eye className="h-3 w-3" />
                {views}
              </span>
            )}
            {message.edited_at && !deleted && <span>edited</span>}
            <span>{timeOf(message.created_at)}</span>
            {mine && !deleted && (read ? <CheckCheck className="h-3.5 w-3.5 text-sky-400" /> : <Check className="h-3.5 w-3.5" />)}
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
            <button
              type="button"
              aria-label="Forward"
              onClick={() => onForward(message)}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <CornerUpRight className="h-3.5 w-3.5" />
            </button>
            {message.body && (
              <button
                type="button"
                aria-label="Copy text"
                onClick={() => void navigator.clipboard.writeText(message.body ?? "")}
                className="rounded-md p-1 text-muted-foreground hover:text-foreground"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              aria-label={saved ? "Remove from saved" : "Save message"}
              onClick={() => onSave(message)}
              className={cn("rounded-md p-1 hover:text-foreground", saved ? "text-accent" : "text-muted-foreground")}
            >
              <Star className={cn("h-3.5 w-3.5", saved && "fill-current")} />
            </button>
            <button
              type="button"
              aria-label={message.pinned_at ? "Unpin message" : "Pin message"}
              onClick={() => onPin(message)}
              className={cn(
                "rounded-md p-1 hover:text-foreground",
                message.pinned_at ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Pin className="h-3.5 w-3.5" />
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
