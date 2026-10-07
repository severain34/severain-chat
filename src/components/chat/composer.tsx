import { useEffect, useRef, useState } from "react";
import { Mic, Paperclip, Send, Square, Timer, Video, X, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Message } from "@/lib/chat";
import { extensionOf, uploadFile } from "@/lib/media";
import { EmojiPicker } from "@/components/chat/emoji-picker";

type Draft = { replyTo: Message | null; editing: Message | null };

export function Composer({
  conversationId,
  userId,
  draft,
  disappearingSeconds = 0,
  onTyping,
  onClearDraft,
  onSent,
}: {
  conversationId: string;
  userId: string;
  draft: Draft;
  disappearingSeconds?: number;
  onTyping?: () => void;
  onClearDraft: () => void;
  onSent: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const draftKey = `draft:${conversationId}`;

  useEffect(() => {
    setText(window.localStorage.getItem(`draft:${conversationId}`) ?? "");
  }, [conversationId]);

  useEffect(() => {
    if (text) window.localStorage.setItem(draftKey, text);
    else window.localStorage.removeItem(draftKey);
  }, [text, draftKey]);

  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const activeText = draft.editing ? (text || draft.editing.body) : text;

  function expiryPatch() {
    return disappearingSeconds > 0
      ? { expires_at: new Date(Date.now() + disappearingSeconds * 1000).toISOString() }
      : {};
  }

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
          ...expiryPatch(),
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

  async function sendSticker(sticker: string) {
    const { error } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: userId,
      kind: "sticker",
      body: sticker,
      reply_to: draft.replyTo?.id ?? null,
      ...expiryPatch(),
    });
    if (error) toast.error(error.message);
    else {
      onClearDraft();
      onSent();
    }
  }

  async function sendAttachment(file: File, kind: "image" | "file" | "video") {
    if (file.size > 50 * 1024 * 1024) {
      toast.error("Files must be smaller than 50 MB");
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
        ...expiryPatch(),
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
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      context.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      let raf = 0;
      const tick = () => {
        analyser.getByteFrequencyData(buffer);
        setLevel(buffer.reduce((a, b) => a + b, 0) / buffer.length / 255);
        raf = requestAnimationFrame(tick);
      };
      tick();

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      recorder.ondataavailable = (event) => chunksRef.current.push(event.data);
      recorder.onstop = async () => {
        cancelAnimationFrame(raf);
        void context.close();
        setLevel(0);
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
            ...expiryPatch(),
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

      {disappearingSeconds > 0 && (
        <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
          <Timer className="h-3 w-3" /> Messages disappear after{" "}
          {disappearingSeconds >= 86400
            ? `${Math.round(disappearingSeconds / 86400)} day(s)`
            : `${Math.round(disappearingSeconds / 3600)} hour(s)`}
        </p>
      )}

      {recording && (
        <div className="mb-2 flex h-8 items-center gap-[3px] px-1">
          {Array.from({ length: 40 }).map((_, index) => (
            <span
              key={index}
              className="w-[3px] rounded-full bg-destructive transition-all"
              style={{ height: `${18 + Math.abs(Math.sin(index * 0.7)) * level * 82}%` }}
            />
          ))}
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
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void sendAttachment(file, "video");
            event.target.value = "";
          }}
        />

        <div className="flex min-w-0 flex-1 items-end gap-1 rounded-3xl bg-surface px-2 py-1 shadow-sm">
          <EmojiPicker onEmoji={(emoji) => setText((prev) => prev + emoji)} onSticker={(s) => void sendSticker(s)} />
          <button
            type="button"
            aria-label="Attach image"
            onClick={() => imageInputRef.current?.click()}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
          >
            <ImageIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Attach video"
            onClick={() => videoInputRef.current?.click()}
            className="hidden h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            <Video className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Attach file"
            onClick={() => fileInputRef.current?.click()}
            className="hidden h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            <Paperclip className="h-5 w-5" />
          </button>

          <textarea
            value={activeText ?? ""}
            onChange={(event) => {
              setText(event.target.value);
              onTyping?.();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submitText();
              }
            }}
            rows={1}
            placeholder={recording ? "Recording voice note…" : "Type a message"}
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>

        {(activeText ?? "").trim() || draft.editing ? (
          <button
            type="button"
            aria-label="Send"
            disabled={busy}
            onClick={() => void submitText()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-opacity disabled:opacity-50"
          >
            <Send className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={recording ? "Stop recording" : "Record voice note"}
            onClick={() => void toggleRecording()}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-sm transition-colors ${
              recording ? "animate-pulse bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground"
            }`}
          >
            {recording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
        )}
      </div>
    </div>
  );
}

