import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Hash, Plus, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { findOrCreateDirect, toggleSaved, useChannels, useContacts, useSavedMessages } from "@/lib/chat";
import { UserAvatar } from "@/components/user-avatar";

export function ContactsPanel({ userId }: { userId: string }) {
  const { data } = useContacts(userId);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-1 p-2">
      {(data ?? []).map(({ profile }) => (
        <button
          key={profile.id}
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const id = await findOrCreateDirect(userId, profile.id);
              void navigate({ to: "/chat/$conversationId", params: { conversationId: id } });
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not open chat");
            } finally {
              setBusy(false);
            }
          }}
          className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent"
        >
          <UserAvatar
            name={profile.display_name}
            path={profile.avatar_url}
            size={40}
            online={Date.now() - new Date(profile.last_seen).getTime() < 120_000}
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{profile.display_name}</span>
            <span className="block truncate text-xs text-muted-foreground">@{profile.username}</span>
          </span>
        </button>
      ))}
      {(data ?? []).length === 0 && (
        <p className="px-2 py-6 text-center text-sm text-muted-foreground">
          No contacts yet — start a chat to add someone.
        </p>
      )}
    </div>
  );
}

export function ChannelsPanel({ userId }: { userId: string }) {
  const { data, refetch } = useChannels(userId);
  const navigate = useNavigate();

  async function joinAndOpen(channelId: string) {
    try {
      await supabase
        .from("conversation_members")
        .upsert({ conversation_id: channelId, user_id: userId, role: "member" }, { onConflict: "conversation_id,user_id" });
      void refetch();
      void navigate({ to: "/chat/$conversationId", params: { conversationId: channelId } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join channel");
    }
  }

  return (
    <div className="space-y-1 p-2">
      {(data ?? []).map((channel) => (
        <button
          key={channel.id}
          type="button"
          onClick={() => void joinAndOpen(channel.id)}
          className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted">
            <Hash className="h-4 w-4 text-muted-foreground" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{channel.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {channel.description ?? "Broadcast channel"}
            </span>
          </span>
          <Plus className="ml-auto h-4 w-4 text-muted-foreground" />
        </button>
      ))}
      {(data ?? []).length === 0 && (
        <p className="px-2 py-6 text-center text-sm text-muted-foreground">No channels yet.</p>
      )}
    </div>
  );
}

export function SavedPanel({ userId }: { userId: string }) {
  const { data, refetch } = useSavedMessages(userId);
  const navigate = useNavigate();

  return (
    <div className="space-y-1 p-2">
      {(data ?? []).map(({ saved, message }) => (
        <div key={saved.id} className="rounded-xl border border-border px-3 py-2">
          <button
            type="button"
            onClick={() =>
              void navigate({
                to: "/chat/$conversationId",
                params: { conversationId: message.conversation_id },
              })
            }
            className="block w-full text-left"
          >
            <p className="line-clamp-2 text-sm">{message.body ?? message.attachment_name ?? "Attachment"}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              {new Date(message.created_at).toLocaleString()}
            </p>
          </button>
          <button
            type="button"
            onClick={async () => {
              await toggleSaved(userId, message.id, true);
              void refetch();
            }}
            className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive"
          >
            <Star className="h-3 w-3 fill-current" /> Remove
          </button>
        </div>
      ))}
      {(data ?? []).length === 0 && (
        <p className="px-2 py-6 text-center text-sm text-muted-foreground">
          Star any message to keep it here.
        </p>
      )}
    </div>
  );
}
