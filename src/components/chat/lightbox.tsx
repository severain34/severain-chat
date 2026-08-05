import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import type { Message } from "@/lib/chat";
import { useSignedUrl } from "@/lib/use-signed-url";

export function Lightbox({
  items,
  index,
  onIndex,
  onClose,
}: {
  items: Message[];
  index: number;
  onIndex: (next: number) => void;
  onClose: () => void;
}) {
  const current = items[index];
  const url = useSignedUrl("chat-media", current?.attachment_url);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex(Math.min(index + 1, items.length - 1));
      if (event.key === "ArrowLeft") onIndex(Math.max(index - 1, 0));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onIndex, onClose]);

  if (!current) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur">
      <header className="flex items-center justify-between px-4 py-3">
        <span className="truncate text-sm text-muted-foreground">
          {current.attachment_name ?? "Media"} · {index + 1}/{items.length}
        </span>
        <span className="flex items-center gap-2">
          {url && (
            <a
              href={url}
              download={current.attachment_name ?? undefined}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground hover:text-foreground"
              aria-label="Download"
            >
              <Download className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </span>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4">
        <button
          type="button"
          aria-label="Previous"
          disabled={index === 0}
          onClick={() => onIndex(index - 1)}
          className="absolute left-2 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {url ? (
          current.kind === "video" ? (
            <video src={url} controls autoPlay className="max-h-full max-w-full rounded-2xl" />
          ) : (
            <img src={url} alt={current.attachment_name ?? "Shared media"} className="max-h-full max-w-full rounded-2xl object-contain" />
          )
        ) : (
          <div className="h-64 w-80 animate-pulse rounded-2xl bg-muted" />
        )}

        <button
          type="button"
          aria-label="Next"
          disabled={index >= items.length - 1}
          onClick={() => onIndex(index + 1)}
          className="absolute right-2 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
