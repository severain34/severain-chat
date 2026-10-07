import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FollowButton, PeopleDialog } from "@/components/chat/social-people";
import { ReelsPanel } from "@/components/chat/reels-panel";
import { useI18n } from "@/lib/i18n";
import type { PeopleKind } from "@/lib/social";
import { useLikesReceived } from "@/lib/profile-stats";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, MessageCircle, Phone, ShieldBan, UserRound } from "lucide-react";
import {
  findOrCreateDirect,
  toggleBlocked,
  useBlocked,
  useCurrentUser,
  useFollowStats,
  useProfileByUsername,
} from "@/lib/chat";
import { UserAvatar } from "@/components/user-avatar";

export const Route = createFileRoute("/_authenticated/u/$username")({
  component: ProfilePage,
  head: () => ({
    meta: [
      { title: "Profile — Vuga Rwanda" },
      { name: "description", content: "View a Vuga Rwanda member profile, follow them or start a chat." },
      { property: "og:title", content: "Profile — Vuga Rwanda" },
      { property: "og:description", content: "View a member profile, follow them or start a chat." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ProfilePage() {
  const [peopleKind, setPeopleKind] = useState<PeopleKind | null>(null);
  const { t } = useI18n();
  const { username } = useParams({ from: "/_authenticated/u/$username" });
  const { userId } = useCurrentUser();
  const { data: profile } = useProfileByUsername(username);
  const { data: stats } = useFollowStats(profile?.id ?? null, userId);
  const { data: likes } = useLikesReceived(profile?.id ?? null);
  const { data: blocked, refetch: refetchBlocked } = useBlocked(userId);

  if (!profile) {
    return <div className="flex w-full items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }

  const isBlocked = (blocked ?? []).some((b) => b.row.blocked_id === profile.id);
  const isSelf = profile.id === userId;

  return (
    <div className="w-full overflow-y-auto">
      <div className="mx-auto max-w-lg px-4 py-6">
        <Link to="/chat" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> {t("back")}
        </Link>

        <div className="border-b border-border p-5 text-center">
          <div className="flex justify-center">
            <UserAvatar name={profile.display_name} path={profile.avatar_url} size={88} />
          </div>
          <h1 className="mt-3 font-display text-xl font-semibold">{profile.display_name}</h1>
          <p className="text-sm text-muted-foreground">@{profile.username}</p>
          {profile.bio && <p className="mt-2 text-sm">{profile.bio}</p>}
          <div className="mt-4 space-y-2 border-y border-border py-3 text-left text-sm">
            <p className="flex items-center gap-2"><UserRound className="h-4 w-4 text-muted-foreground" /> @{profile.username}</p>
            {profile.phone && <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" /> {profile.phone}</p>}
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 text-sm">
            {([
              [likes?.reels ?? 0, "reels", null],
              [likes?.likes ?? 0, "likes", "received"],
              [stats?.followers ?? 0, "followers", "followers"],
              [stats?.following ?? 0, "following", "following"],
            ] as const).map(([n, label, kind]) => (
              <Button key={label} variant="ghost" className="h-auto min-w-0 flex-col gap-1 px-1 py-2" onClick={() => { if (kind) setPeopleKind(kind); else document.getElementById("profile-reels")?.scrollIntoView({ behavior: "smooth" }); }}>
                <strong className="block text-lg">{n}</strong>
                <span className="max-w-full break-words text-xs text-muted-foreground">{t(label)}</span>
              </Button>
            ))}
          </div>

          {!isSelf && userId && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <FollowButton userId={userId} targetId={profile.id} />
              <Button variant="outline"
                type="button"
                onClick={async () => {
                  try {
                    const id = await findOrCreateDirect(userId, profile.id);
                    window.location.href = `/chat/${id}`;
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Could not open chat");
                  }
                }}
                className="flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm"
              >
                <MessageCircle className="h-4 w-4" /> {t("message")}
              </Button>
              <Button variant="outline"
                type="button"
                onClick={async () => {
                  await toggleBlocked(userId, profile.id, isBlocked);
                  void refetchBlocked();
                  toast.success(isBlocked ? "User unblocked" : "User blocked");
                }}
                className="flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm text-destructive"
              >
                <ShieldBan className="h-4 w-4" /> {t(isBlocked ? "unblock" : "block")}
              </Button>
            </div>
          )}
        </div>
        {userId && <div id="profile-reels"><ReelsPanel userId={userId} authorId={profile.id} /></div>}
        {userId && peopleKind && <PeopleDialog kind={peopleKind} targetId={profile.id} userId={userId} onClose={() => setPeopleKind(null)} />}
      </div>
    </div>
  );
}
