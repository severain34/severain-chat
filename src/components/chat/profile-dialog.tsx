import { useEffect, useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/chat";
import { extensionOf, uploadFile } from "@/lib/media";
import { UserAvatar } from "@/components/user-avatar";
import { useFollowStats } from "@/lib/chat";
import { LanguageSelect } from "@/components/chat/language-select";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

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
  const { data: stats } = useFollowStats(profile.id, profile.id);
  const { t } = useI18n();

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
          <h2 className="font-display text-lg font-semibold">{t("profile")}</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <UserAvatar name={displayName} path={avatarPath} size={64} />
          <label className="cursor-pointer rounded-lg border border-border px-3 py-2 text-sm">
            {t("photo")}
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

        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 text-center text-sm">
          <span><strong className="block text-base">{stats?.followers ?? 0}</strong><span className="text-muted-foreground">{t("followers")}</span></span>
          <span><strong className="block text-base">{stats?.following ?? 0}</strong><span className="text-muted-foreground">{t("following")}</span></span>
        </div>

        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">{t("username")} · @{profile.username}</span>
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
          placeholder={t("about")}
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
        />

        {profile.phone && <div className="rounded-lg border border-border px-3 py-2"><p className="text-xs text-muted-foreground">{t("phone")}</p><p className="text-sm">{profile.phone}</p></div>}
        <div className="space-y-1"><span className="text-xs text-muted-foreground">{t("language")}</span><LanguageSelect /></div>
        <Button type="button" disabled={busy} onClick={() => void save()} className="w-full">{t("save")}</Button>
      </div>
    </div>
  );
}
