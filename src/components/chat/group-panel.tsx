import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Check, Crown, FileText, Link2, LogOut, Pencil, Search, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import {
  addMembers,
  removeMember,
  searchProfiles,
  setMemberRole,
  updateConversation,
  type Conversation,
  type Member,
  type Message,
  type Profile,
  presenceLabel,
} from "@/lib/chat";
import { UserAvatar } from "@/components/user-avatar";
import { useSignedUrl } from "@/lib/use-signed-url";
import { useI18n } from "@/lib/i18n";

function MediaThumb({ message, onOpen }: { message: Message; onOpen: () => void }) {
  const url = useSignedUrl("chat-media", message.attachment_url);
  return (
    <button type="button" onClick={onOpen} className="aspect-square overflow-hidden rounded-lg bg-muted">
      {url ? (
        message.kind === "video" ? (
          <video src={url} className="h-full w-full object-cover" muted playsInline />
        ) : (
          <img src={url} alt={message.attachment_name ?? "Shared media"} className="h-full w-full object-cover" />
        )
      ) : null}
    </button>
  );
}

export function GroupPanel({
  conversation,
  members,
  participants,
  shared,
  userId,
  onClose,
  onChanged,
  onOpenMedia,
}: {
  conversation: Conversation;
  members: Member[];
  participants: Profile[];
  shared: Message[];
  userId: string;
  onClose: () => void;
  onChanged: () => void;
  onOpenMedia: (message: Message) => void;
}) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"members" | "media" | "links" | "docs">("members");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(conversation.name ?? "");
  const [description, setDescription] = useState(conversation.description ?? "");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [adding, setAdding] = useState(false);

  const iAmAdmin =
    conversation.created_by === userId || members.some((m) => m.user_id === userId && m.role === "admin");
  const isDirect = conversation.type === "direct";
  const directProfile = participants.find((profile) => profile.id !== userId);
  const { t } = useI18n();
  const media = shared.filter((message) => message.kind === "image" || message.kind === "video");
  const links = shared.filter((message) => /https?:\/\/\S+/i.test(message.body ?? ""));
  const docs = shared.filter((message) => !!message.attachment_url && message.kind !== "image" && message.kind !== "video");

  async function runSearch(value: string) {
    setTerm(value);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    const found = await searchProfiles(value, userId);
    setResults(found.filter((p) => !members.some((m) => m.user_id === p.id)));
  }

  async function guard(action: () => Promise<void>, message: string) {
    try {
      await action();
      toast.success(message);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    }
  }

  return (
    <aside className="flex w-full max-w-sm shrink-0 flex-col border-l border-border bg-surface">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-display text-sm font-semibold">
           {isDirect ? t("contactInfo") : conversation.type === "channel" ? "Channel info" : "Group info"}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close info panel">
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      </header>

      <div className="border-b border-border px-4 py-4 text-center">
        <div className="mx-auto w-fit">
          <UserAvatar
            name={isDirect ? (directProfile?.display_name ?? "Chat") : (conversation.name ?? "Chat")}
            path={isDirect ? directProfile?.avatar_url : conversation.avatar_url}
            size={72}
          />
        </div>
        {editing ? (
          <div className="mt-3 space-y-2 text-left">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Name"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Description"
              rows={2}
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  void guard(async () => {
                    await updateConversation(conversation.id, { name, description: description || null });
                    setEditing(false);
                  }, "Details updated")
                }
                className="flex-1 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-border px-3 py-2 text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-3 font-display text-base font-semibold">
               {isDirect ? directProfile?.display_name : conversation.name}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
               {isDirect ? presenceLabel(directProfile, t("online"), t("lastSeen")) : conversation.description || "No description"}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
               {isDirect ? `@${directProfile?.username ?? ""}` : `${members.length} ${t("members").toLowerCase()}`} · {media.length} {t("media").toLowerCase()}
            </p>
            {iAmAdmin && !isDirect && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="mx-auto mt-3 flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit details
              </button>
            )}
          </>
        )}
      </div>

        {isDirect && <div className="space-y-3 border-b border-border px-4 py-4 text-sm">
          {directProfile?.bio && <div><p className="text-xs text-muted-foreground">{t("about")}</p><p>{directProfile.bio}</p></div>}
          <div><p className="text-xs text-muted-foreground">{t("username")}</p><p>@{directProfile?.username}</p></div>
          {directProfile?.phone && <div><p className="text-xs text-muted-foreground">{t("phone")}</p><p>{directProfile.phone}</p></div>}
        </div>}

      <nav className="flex gap-1 border-b border-border px-3 py-2">
        {([...(isDirect ? [] : ["members"]), "media", "links", "docs"] as ("members" | "media" | "links" | "docs")[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-medium capitalize transition-colors ${
              tab === value ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
             {t(value)}
          </button>
        ))}
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {tab === "members" && (
          <div className="space-y-1">
            {iAmAdmin && !isDirect && (
              <>
                <button
                  type="button"
                  onClick={() => setAdding((v) => !v)}
                  className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  <UserPlus className="h-4 w-4" /> Add members
                </button>
                {adding && (
                  <div className="rounded-xl border border-border p-2">
                    <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-2 py-1.5">
                      <Search className="h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        autoFocus
                        value={term}
                        onChange={(event) => void runSearch(event.target.value)}
                        placeholder="Search people"
                        className="w-full bg-transparent text-sm outline-none"
                      />
                    </div>
                    <div className="mt-1 max-h-48 overflow-y-auto">
                      {results.map((person) => (
                        <button
                          key={person.id}
                          type="button"
                          onClick={() =>
                            void guard(async () => {
                              await addMembers(conversation.id, [person.id]);
                              setResults((prev) => prev.filter((p) => p.id !== person.id));
                            }, `${person.display_name} added`)
                          }
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent"
                        >
                          <UserAvatar name={person.display_name} path={person.avatar_url} size={28} />
                          <span className="min-w-0 flex-1 truncate text-sm">{person.display_name}</span>
                          <Check className="h-3.5 w-3.5 text-primary" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {members.map((member) => {
              const profile = participants.find((p) => p.id === member.user_id);
              if (!profile) return null;
              return (
                <div key={member.id} className="flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-accent">
                  <UserAvatar name={profile.display_name} path={profile.avatar_url} size={36} />
                  <Link
                    to="/u/$username"
                    params={{ username: profile.username }}
                    className="min-w-0 flex-1"
                  >
                    <span className="block truncate text-sm font-medium">{profile.display_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">@{profile.username}</span>
                  </Link>
                  {member.role === "admin" && <Crown className="h-3.5 w-3.5 text-primary" />}
                  {iAmAdmin && !isDirect && member.user_id !== userId && (
                    <>
                      <button
                        type="button"
                        aria-label={member.role === "admin" ? "Demote" : "Promote to admin"}
                        onClick={() =>
                          void guard(
                            () =>
                              setMemberRole(
                                conversation.id,
                                member.user_id,
                                member.role === "admin" ? "member" : "admin",
                              ),
                            "Role updated",
                          )
                        }
                        className="rounded-md p-1 text-muted-foreground hover:text-primary"
                      >
                        <Crown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove member"
                        onClick={() =>
                          void guard(() => removeMember(conversation.id, member.user_id), "Member removed")
                        }
                        className="rounded-md p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === "media" && (
          <div className="grid grid-cols-3 gap-1.5">
            {media.map((message) => (
              <MediaThumb key={message.id} message={message} onOpen={() => onOpenMedia(message)} />
            ))}
            {media.length === 0 && (
              <p className="col-span-3 py-8 text-center text-xs text-muted-foreground">No media shared yet.</p>
            )}
          </div>
        )}
        {tab === "links" && <div className="space-y-2">
          {links.map((message) => {
            const url = message.body?.match(/https?:\/\/\S+/i)?.[0];
            return url ? <a key={message.id} href={url} target="_blank" rel="noreferrer" className="flex items-start gap-2 rounded-lg border border-border p-3 text-sm text-primary hover:bg-accent"><Link2 className="mt-0.5 h-4 w-4 shrink-0" /><span className="break-all">{url}</span></a> : null;
          })}
          {links.length === 0 && <p className="py-8 text-center text-xs text-muted-foreground">No links shared yet.</p>}
        </div>}
        {tab === "docs" && <div className="space-y-2">
          {docs.map((message) => <div key={message.id} className="flex items-center gap-3 rounded-lg border border-border p-3"><FileText className="h-5 w-5 text-primary" /><div className="min-w-0"><p className="truncate text-sm">{message.attachment_name ?? "Document"}</p><p className="text-xs text-muted-foreground">{new Date(message.created_at).toLocaleDateString()}</p></div></div>)}
          {docs.length === 0 && <p className="py-8 text-center text-xs text-muted-foreground">No documents shared yet.</p>}
        </div>}
      </div>

      {!isDirect && (
        <footer className="border-t border-border p-3">
          <button
            type="button"
            onClick={() =>
              void guard(async () => {
                await removeMember(conversation.id, userId);
                void navigate({ to: "/chat" });
              }, "You left the chat")
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
          >
            <LogOut className="h-4 w-4" /> Leave {conversation.type}
          </button>
        </footer>
      )}
    </aside>
  );
}
