import { useEffect, useState } from "react";
import { Ban, Bell, BellRing, Download, Eye, Languages, LogOut, Moon, Palette, Pencil, ShieldCheck, Sun, UserRound } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/chat";
import { toggleBlocked, useBlocked } from "@/lib/chat";
import { useTheme } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { UserAvatar } from "@/components/user-avatar";
import { LanguageSelect } from "@/components/chat/language-select";
import { ProfileDialog } from "@/components/chat/profile-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

function SettingRow({ icon: Icon, title, description, control }: {
  icon: typeof Eye;
  title: string;
  description: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex min-h-16 items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs leading-5 text-muted-foreground">{description}</span>
      </span>
      {control}
    </div>
  );
}

export function SettingsPanel({ profile, onProfileSaved, onSignOut }: {
  profile: Profile;
  onProfileSaved: () => void;
  onSignOut: () => void;
}) {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();
  const { data: blocked, refetch: refetchBlocked } = useBlocked(profile.id);
  const [profileOpen, setProfileOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sound, setSound] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">("unsupported");

  useEffect(() => {
    setSound(window.localStorage.getItem("senganeza-notification-sound") !== "off");
    setNotificationPermission("Notification" in window ? Notification.permission : "unsupported");
  }, []);

  async function updatePrivacy(field: "show_last_seen" | "show_read_receipts", value: boolean) {
    setSaving(true);
    const patch = field === "show_last_seen" ? { show_last_seen: value } : { show_read_receipts: value };
    const { error } = await supabase.from("profiles").update(patch).eq("id", profile.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await onProfileSaved();
    toast.success(t("privacySaved"));
  }

  async function enableNotifications() {
    if (!("Notification" in window)) return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  }

  async function unblock(otherId: string) {
    await toggleBlocked(profile.id, otherId, true);
    await refetchBlocked();
    toast.success(t("unblocked"));
  }

  return (
    <div className="min-h-full bg-background">
      <div className="border-b border-border px-4 pb-5 pt-6">
        <p className="text-xs font-semibold uppercase text-primary">{t("account")}</p>
        <h1 className="mt-1 font-display text-2xl font-semibold">{t("settings")}</h1>
      </div>

      <div className="space-y-6 p-3 pb-8">
        <section className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="flex items-center gap-3 p-4">
            <UserAvatar name={profile.display_name} path={profile.avatar_url} size={58} online />
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display font-semibold">{profile.display_name}</h2>
              <p className="truncate text-sm text-muted-foreground">@{profile.username}</p>
              {profile.bio && <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{profile.bio}</p>}
            </div>
            <Button variant="ghost" size="icon" onClick={() => setProfileOpen(true)} aria-label={t("editProfile")} title={t("editProfile")}><Pencil /></Button>
          </div>
          <div className="grid grid-cols-2 border-t border-border text-xs">
            <div className="border-r border-border px-4 py-3"><span className="block text-muted-foreground">{t("username")}</span><span className="mt-1 block truncate">@{profile.username}</span></div>
            <div className="px-4 py-3"><span className="block text-muted-foreground">{t("phone")}</span><span className="mt-1 block truncate">{profile.phone ?? t("notAdded")}</span></div>
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 px-1"><ShieldCheck className="h-4 w-4 text-primary" /><h2 className="text-xs font-semibold uppercase text-muted-foreground">{t("privacy")}</h2></div>
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <SettingRow icon={Eye} title={t("lastSeenPrivacy")} description={t("lastSeenPrivacyHint")} control={<Switch disabled={saving} checked={profile.show_last_seen} onCheckedChange={(value) => void updatePrivacy("show_last_seen", value)} aria-label={t("lastSeenPrivacy")} />} />
            <SettingRow icon={UserRound} title={t("readReceipts")} description={t("readReceiptsHint")} control={<Switch disabled={saving} checked={profile.show_read_receipts} onCheckedChange={(value) => void updatePrivacy("show_read_receipts", value)} aria-label={t("readReceipts")} />} />
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 px-1"><Bell className="h-4 w-4 text-primary" /><h2 className="text-xs font-semibold uppercase text-muted-foreground">{t("notifications")}</h2></div>
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <SettingRow icon={BellRing} title={t("desktopAlerts")} description={notificationPermission === "granted" ? t("alertsOn") : t("alertsOff")} control={<Button size="sm" variant={notificationPermission === "granted" ? "secondary" : "outline"} onClick={() => void enableNotifications()} disabled={notificationPermission === "unsupported" || notificationPermission === "granted"}>{notificationPermission === "granted" ? t("enabled") : t("enable")}</Button>} />
            <SettingRow icon={Bell} title={t("messageSounds")} description={t("messageSoundsHint")} control={<Switch checked={sound} onCheckedChange={(value) => { setSound(value); window.localStorage.setItem("senganeza-notification-sound", value ? "on" : "off"); }} aria-label={t("messageSounds")} />} />
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 px-1"><Palette className="h-4 w-4 text-primary" /><h2 className="text-xs font-semibold uppercase text-muted-foreground">{t("appearance")}</h2></div>
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <SettingRow icon={theme === "dark" ? Moon : Sun} title={t("theme")} description={theme === "dark" ? t("darkMode") : t("lightMode")} control={<Switch checked={theme === "dark"} onCheckedChange={(value) => setTheme(value ? "dark" : "light")} aria-label={t("theme")} />} />
            <SettingRow icon={Languages} title={t("language")} description={t("languageHint")} control={<div className="w-32"><LanguageSelect /></div>} />
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 px-1"><Ban className="h-4 w-4 text-primary" /><h2 className="text-xs font-semibold uppercase text-muted-foreground">{t("blockedContacts")}</h2></div>
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            {(blocked ?? []).length === 0 ? <p className="px-4 py-5 text-center text-sm text-muted-foreground">{t("noBlockedContacts")}</p> : (blocked ?? []).map(({ row, profile: blockedProfile }) => (
              <div key={row.id} className="flex items-center gap-3 border-b border-border p-3 last:border-0">
                <UserAvatar name={blockedProfile?.display_name ?? t("unknownUser")} path={blockedProfile?.avatar_url} size={38} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{blockedProfile?.display_name ?? t("unknownUser")}</p><p className="truncate text-xs text-muted-foreground">@{blockedProfile?.username ?? "—"}</p></div>
                <Button size="sm" variant="outline" onClick={() => void unblock(row.blocked_id)}>{t("unblock")}</Button>
              </div>
            ))}
          </div>
        </section>

        <Button asChild variant="outline" className="w-full"><Link to="/install"><Download />{t("installComputer")}</Link></Button>

        <AlertDialog>
          <AlertDialogTrigger asChild><Button variant="outline" className="w-full text-destructive hover:text-destructive"><LogOut />{t("logout")}</Button></AlertDialogTrigger>
          <AlertDialogContent className="max-w-sm rounded-lg">
            <AlertDialogHeader><AlertDialogTitle>{t("logoutTitle")}</AlertDialogTitle><AlertDialogDescription>{t("logoutBody")}</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>{t("cancel")}</AlertDialogCancel><AlertDialogAction onClick={onSignOut} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{t("logout")}</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {profileOpen && <ProfileDialog profile={profile} onClose={() => setProfileOpen(false)} onSaved={onProfileSaved} />}
    </div>
  );
}