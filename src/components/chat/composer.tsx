import { useRef, useState } from "react";
import { Mic, Paperclip, Send, Square, X, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Message } from "@/lib/chat";
import { extensionOf, uploadFile } from "@/lib/media";

type Draft = { replyTo: Message | null; editing: Message | null };

export function Composer({
  conversationId,
  userId,
  draft,
  onClearDraft,
  onSent,
}: {
  conversationId: string;
  userId: string;
  draft: Draft;
  onClearDraft: () => void;
  onSent: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const activeText = draft.editing ? (text || draft.editing.body) : text;

  async function submitText() {
    const body = (draft.editing ? activeText : text)?.trim();
    if (!body) return;
    setBusy(true);
    try {
      if (draft.editing) {
        const { error } = await supabase
          .from("messages")
          .update({ body, edited_at: new Date().toISOString() })
          .eq("id", draft.editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("messages").insert({
          conversation_id: conversationId,
          sender_id: userId,
          kind: "text",
          body,
          reply_to: draft.replyTo?.id ?? null,
        });
        if (error) throw error;
      }
      setText("");
      onClearDraft();
      onSent();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
    } finally {
      setBusy(false);
    }
  }

  async function sendAttachment(file: File, kind: "image" | "file") {
    if (file.size > 25 * 1024 * 1024) {
      toast.error("Files must be smaller than 25 MB");
      return;
    }
    setBusy(true);
    try {
      const path = await uploadFile("chat-media", userId, file, extensionOf(file.name, "bin"));
      const { error } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: userId,
        kind,
        body: null,
        attachment_url: path,
        attachment_name: file.name,
        attachment_size: file.size,
        reply_to: draft.replyTo?.id ?? null,
      });
      if (error) throw error;
      onClearDraft();
      onSent();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      recorder.ondataavailable = (event) => chunksRef.current.push(event.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const duration = Date.now() - startedAtRef.current;
        if (duration < 700) return;
        setBusy(true);
        try {
          const path = await uploadFile("chat-media", userId, blob, "webm");
          const { error } = await supabase.from("messages").insert({
            conversation_id: conversationId,
            sender_id: userId,
            kind: "voice",
            attachment_url: path,
            duration_ms: duration,
            reply_to: draft.replyTo?.id ?? null,
          });
          if (error) throw error;
          onClearDraft();
          onSent();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not send voice note");
        } finally {
          setBusy(false);
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      toast.error("Microphone access was denied");
    }
  }

  return (
    <div className="border-t border-border bg-surface/80 px-3 py-3 backdrop-blur md:px-5">
      {(draft.replyTo || draft.editing) && (
        <div className="mb-2 flex items-center gap-2 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs">
          <span className="font-medium text-primary">{draft.editing ? "Editing" : "Replying to"}</span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {(draft.editing ?? draft.replyTo)?.body || "Attachment"}
          </span>
          <button type="button" onClick={onClearDraft} aria-label="Cancel">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void sendAttachment(file, "file");
            event.target.value = "";
          }}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void sendAttachment(file, "image");
            event.target.value = "";
          }}
        />

        <button
          type="button"
          aria-label="Attach image"
          onClick={() => imageInputRef.current?.click()}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground"
        >
          <ImageIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Attach file"
          onClick={() => fileInputRef.current?.click()}
          className="hidden h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground sm:flex"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        <textarea
          value={activeText ?? ""}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submitText();
            }
          }}
          rows={1}
          placeholder={recording ? "Recording voice note…" : "Write a message"}
          className="max-h-40 min-h-10 flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
        />

        <button
          type="button"
          aria-label={recording ? "Stop recording" : "Record voice note"}
          onClick={() => void toggleRecording()}
          className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
            recording
              ? "animate-pulse border-destructive text-destructive"
              : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <button
          type="button"
          aria-label="Send"
          disabled={busy}
          onClick={() => void submitText()}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
