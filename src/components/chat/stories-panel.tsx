import { useRef, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStories, type Profile, type Story } from "@/lib/chat";
import { extensionOf, uploadFile } from "@/lib/media";
import { useSignedUrl } from "@/lib/use-signed-url";
import { UserAvatar } from "@/components/user-avatar";

function StoryViewer({ entry, onClose }: { entry: { story: Story; author: Profile }; onClose: () => void }) {
  const url = useSignedUrl("chat-media", entry.story.media_url);
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/85 p-6" onClick={onClose}>
      <div className="flex items-center gap-3 text-sm text-white">
        <UserAvatar name={entry.author.display_name} path={entry.author.avatar_url} size={36} />
        {entry.author.display_name}
      </div>
      {url && <img src={url} alt="Story" className="max-h-[70vh] rounded-2xl object-contain" />}
      {entry.story.caption && <p className="max-w-md text-center text-sm text-white/90">{entry.story.caption}</p>}
    </div>
  );
}

export function StoriesPanel({ userId }: { userId: string }) {
  const { data, refetch } = useStories(userId);
  const [active, setActive] = useState<{ story: Story; author: Profile } | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function addStory(file: File) {
    setBusy(true);
    try {
      const path = await uploadFile("chat-media", userId, file, extensionOf(file.name, "jpg"));
      const { error } = await supabase.from("stories").insert({
        user_id: userId,
        media_url: path,
        expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      });
      if (error) throw error;
      toast.success("Story posted for 24 hours");
      void refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not post story");
    } finally {
      setBusy(false);
    }
  }

  async function open(entry: { story: Story; author: Profile }) {
    setActive(entry);
    await supabase
      .from("story_views")
      .upsert({ story_id: entry.story.id, viewer_id: userId }, { onConflict: "story_id,viewer_id" });
  }

  return (
    <div className="space-y-2 p-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void addStory(file);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border px-3 py-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <Plus className="h-4 w-4" /> Add to your story
      </button>

      {(data ?? []).map((entry) => (
        <button
          key={entry.story.id}
          type="button"
          onClick={() => void open(entry)}
          className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent"
        >
          <span className="rounded-full p-[2px] ring-2 ring-primary">
            <UserAvatar name={entry.author.display_name} path={entry.author.avatar_url} size={40} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{entry.author.display_name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {new Date(entry.story.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </span>
        </button>
      ))}

      {(data ?? []).length === 0 && (
        <p className="px-2 py-6 text-center text-sm text-muted-foreground">No active stories.</p>
      )}

      {active && <StoryViewer entry={active} onClose={() => setActive(null)} />}
    </div>
  );
}
