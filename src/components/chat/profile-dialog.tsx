import { useEffect, useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/chat";
import { extensionOf, uploadFile } from "@/lib/media";
import { UserAvatar } from "@/components/user-avatar";

export function ProfileDialog({
  profile,
  onClose,
  onSaved,
}: {
  profile: Profile;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarPath, setAvatarPath] = useState(profile.avatar_url);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(profile.display_name);
    setBio(profile.bio ?? "");
    setAvatarPath(profile.avatar_url);
  }, [profile]);

  async function save() {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: displayName.trim() || profile.username, bio: bio.trim() || null, avatar_url: avatarPath })
        .eq("id", profile.id);
      if (error) throw error;
      toast.success("Profile updated");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save profile");
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatar(file: File) {
    setBusy(true);
    try {
      const path = await uploadFile("avatars", profile.id, file, extensionOf(file.name, "png"));
      setAvatarPath(path);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="surface-panel w-full max-w-sm space-y-4 p-5"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-label="Edit profile"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Your profile</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <UserAvatar name={displayName} path={avatarPath} size={64} />
          <label className="cursor-pointer rounded-xl border border-border px-3 py-2 text-sm">
            Change photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleAvatar(file);
                event.target.value = "";
              }}
            />
          </label>
        </div>

        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">@{profile.username}</span>
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={60}
            placeholder="Display name"
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
        </div>

        <textarea
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={160}
          rows={3}
          placeholder="A short bio"
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
        />

        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          Save changes
        </button>
      </div>
    </div>
  );
}
