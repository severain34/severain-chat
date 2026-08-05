import { useState } from "react";
import { Smile } from "lucide-react";
import { EMOJIS, STICKERS } from "@/lib/chat";

export function EmojiPicker({
  onEmoji,
  onSticker,
}: {
  onEmoji: (emoji: string) => void;
  onSticker: (sticker: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"emoji" | "stickers">("emoji");

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Emoji and stickers"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground"
      >
        <Smile className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute bottom-12 left-0 z-40 w-64 rounded-2xl border border-border bg-popover p-2 shadow-lg">
          <div className="mb-2 flex gap-1">
            {(["emoji", "stickers"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`flex-1 rounded-lg px-2 py-1 text-xs font-medium capitalize ${
                  tab === value ? "bg-primary/15 text-primary" : "text-muted-foreground"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="grid max-h-48 grid-cols-8 gap-1 overflow-y-auto">
            {(tab === "emoji" ? EMOJIS : STICKERS).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  if (tab === "emoji") onEmoji(item);
                  else {
                    onSticker(item);
                    setOpen(false);
                  }
                }}
                className={`rounded-lg p-1 transition-transform hover:scale-125 ${tab === "stickers" ? "text-2xl" : "text-lg"}`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
