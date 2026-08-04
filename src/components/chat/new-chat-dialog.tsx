import { useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { createGroup, findOrCreateDirect, searchProfiles, type Profile } from "@/lib/chat";
import { UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";

type Mode = "direct" | "group" | "channel";

export function NewChatDialog({
  userId,
  onClose,
  onCreated,
}: {
  userId: string;
  onClose: () => void;
  onCreated: (conversationId: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("direct");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [selected, setSelected] = useState<Profile[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function runSearch(value: string) {
    setTerm(value);
    try {
      setResults(await searchProfiles(value, userId));
    } catch {
      setResults([]);
    }
  }

  async function pick(profile: Profile) {
    if (mode === "direct") {
      setBusy(true);
      try {
        const id = await findOrCreateDirect(userId, profile.id);
        await supabase.from("contacts").upsert(
          { user_id: userId, contact_id: profile.id },
          { onConflict: "user_id,contact_id" },
        );
        onCreated(id);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not start chat");
      } finally {
        setBusy(false);
      }
      return;
    }
    setSelected((prev) => (prev.some((p) => p.id === profile.id) ? prev : [...prev, profile]));
  }

  async function create() {
    if (!name.trim()) {
      toast.error("Give it a name first");
      return;
    }
    setBusy(true);
    try {
      const id = await createGroup(userId, name.trim(), selected.map((p) => p.id), mode as "group" | "channel");
      onCreated(id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="surface-panel w-full max-w-md space-y-4 p-5"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-label="Start a new conversation"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">New conversation</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <div className="flex gap-1 rounded-xl border border-border p-1">
          {(["direct", "group", "channel"] as Mode[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                mode === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {value}
            </button>
          ))}
        </div>

        {mode !== "direct" && (
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={mode === "group" ? "Group name" : "Channel name"}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
        )}

        <input
          value={term}
          onChange={(event) => void runSearch(event.target.value)}
          placeholder="Search people by username"
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
        />

        {selected.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {selected.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => setSelected((prev) => prev.filter((p) => p.id !== profile.id))}
                className="rounded-full border border-border px-2.5 py-1 text-xs"
              >
                {profile.display_name} ×
              </button>
            ))}
          </div>
        )}

        <div className="max-h-64 space-y-1 overflow-y-auto">
          {results.map((profile) => (
            <button
              key={profile.id}
              type="button"
              disabled={busy}
              onClick={() => void pick(profile)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent"
            >
              <UserAvatar name={profile.display_name} path={profile.avatar_url} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{profile.display_name}</span>
                <span className="block truncate text-xs text-muted-foreground">@{profile.username}</span>
              </span>
            </button>
          ))}
          {term.length > 1 && results.length === 0 && (
            <p className="px-2 py-4 text-sm text-muted-foreground">No one found.</p>
          )}
        </div>

        {mode !== "direct" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void create()}
            className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            Create {mode}
          </button>
        )}
      </div>
    </div>
  );
}
