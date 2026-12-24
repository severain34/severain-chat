import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { createSignalInbox, type CallSignal } from "@/lib/call-signaling";

export type Call = Tables<"calls">;
type Role = "caller" | "callee";

export type ActiveCall = {
  call: Call;
  role: Role;
  phase: "ringing" | "connecting" | "live";
  local: MediaStream | null;
  remote: MediaStream | null;
};

type Ctx = {
  active: ActiveCall | null;
  busy: boolean;
  mediaError: string | null;
  startCall: (otherId: string, conversationId: string | null, kind: "voice" | "video") => Promise<void>;
  accept: () => Promise<void>;
  hangup: () => Promise<void>;
  toggleMute: () => boolean;
  toggleCamera: () => boolean;
  clearMediaError: () => void;
};

const CallContext = createContext<Ctx | null>(null);
const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }];

export function callMediaErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera or microphone access is blocked. Click the camera or lock icon in your browser's address bar, set Camera and Microphone to Allow, then try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No working camera or microphone was found. Connect a device, check your browser settings, then try again.";
  }
  if (name === "NotReadableError" || name === "AbortError") {
    return "Another app may be using your camera or microphone. Close that app, then try the call again.";
  }
  if (name === "NotSupportedError") {
    return "Calls need a secure HTTPS page and a browser with camera and microphone support.";
  }
  return "The camera or microphone could not be opened. Check your browser permissions and devices, then try again.";
}

async function requestLocalMedia(kind: "voice" | "video"): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new DOMException("Media devices are unavailable", "NotSupportedError");
  }
  return navigator.mediaDevices.getUserMedia({ audio: true, video: kind === "video" });
}

export function useCalls() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useCalls must be used inside CallProvider");
  return ctx;
}

export function CallProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [active, setActive] = useState<ActiveCall | null>(null);
  const [busy, setBusy] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const activeRef = useRef<ActiveCall | null>(null);
  const busyRef = useRef(false);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const stopSignalsRef = useRef<(() => void) | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const readActive = (): ActiveCall | null => activeRef.current;

  const update = useCallback((next: ActiveCall | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);

  const changeBusy = useCallback((next: boolean) => {
    busyRef.current = next;
    setBusy(next);
  }, []);

  const cleanup = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current = null;
    stopSignalsRef.current?.();
    stopSignalsRef.current = null;
    pendingIce.current = [];
    update(null);
  }, [update]);

  async function send(signal: CallSignal, callId = activeRef.current?.call.id) {
    if (!callId) return;
    const { error } = await supabase.from("call_signals").insert({
      call_id: callId, sender_id: userId, payload: JSON.parse(JSON.stringify(signal)),
    });
    if (error) throw error;
  }

  async function setupPeer(call: Call, role: Role, local: MediaStream) {
    localRef.current = local;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    pcRef.current = pc;
    local.getTracks().forEach((track) => pc.addTrack(track, local));
    const tracks: MediaStreamTrack[] = [];
    let offerCreated = false;

    pc.ontrack = (event) => {
      if (!tracks.includes(event.track)) tracks.push(event.track);
      const remote = new MediaStream(tracks);
      const current = activeRef.current;
      if (current) update({ ...current, remote });
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) void send({ type: "ice", candidate: event.candidate.toJSON() }).catch(() => {
        toast.error("Could not send call connection details. Please try again.");
        void hangup();
      });
    };
    pc.onconnectionstatechange = () => {
      const current = activeRef.current;
      if (pc.connectionState === "connected" && current) update({ ...current, phase: "live" });
      if (pc.connectionState === "failed") {
        toast.error("Call connection failed. Check your network and try again.");
        void hangup();
      }
    };

    const handleSignal = async (signal: CallSignal) => {
      if (pcRef.current !== pc || activeRef.current?.call.id !== call.id) return;
      const peer = pc;
      if (signal.type === "ready") {
        if (role === "callee") {
          return;
        }
        if (offerCreated || peer.signalingState !== "stable") return;
        offerCreated = true;
        try {
          const offer = await peer.createOffer();
          await peer.setLocalDescription(offer);
          await send({ type: "offer", sdp: { type: "offer", sdp: offer.sdp ?? "" } }, call.id);
        } catch (error) {
          offerCreated = false;
          throw error;
        }
      } else if (signal.type === "offer" && role === "callee") {
        await peer.setRemoteDescription(signal.sdp);
        for (const candidate of pendingIce.current) await peer.addIceCandidate(candidate);
        pendingIce.current = [];
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        await send({ type: "answer", sdp: { type: "answer", sdp: answer.sdp ?? "" } }, call.id);
      } else if (signal.type === "answer" && role === "caller") {
        await peer.setRemoteDescription(signal.sdp);
        for (const candidate of pendingIce.current) await peer.addIceCandidate(candidate);
        pendingIce.current = [];
      } else if (signal.type === "ice") {
        const candidate: RTCIceCandidateInit = {
          ...(signal.candidate.candidate !== undefined ? { candidate: signal.candidate.candidate } : {}),
          ...(signal.candidate.sdpMid !== undefined ? { sdpMid: signal.candidate.sdpMid } : {}),
          ...(signal.candidate.sdpMLineIndex !== undefined ? { sdpMLineIndex: signal.candidate.sdpMLineIndex } : {}),
          ...(signal.candidate.usernameFragment !== undefined ? { usernameFragment: signal.candidate.usernameFragment } : {}),
        };
        if (peer.remoteDescription) await peer.addIceCandidate(candidate);
        else pendingIce.current.push(candidate);
      } else if (signal.type === "hangup") {
        cleanup();
      }
    };

    // Stored messages survive late joins and blocked websocket connections.
    // Polls are serial; only the other participant's messages are read through RLS.
    let stopped = false;
    let timer: number | undefined;
    let failures = 0;
    const inbox = createSignalInbox(handleSignal);
    const poll = async () => {
      if (stopped) return;
      try {
        const { data, error } = await supabase.from("call_signals").select("id,payload")
          .eq("call_id", call.id).neq("sender_id", userId)
          .order("created_at", { ascending: true }).order("id", { ascending: true });
        if (error) throw error;
        for (const row of data ?? []) {
          if (stopped) return;
          await inbox(row.id, row.payload);
        }
        failures = 0;
      } catch {
        failures += 1;
        if (failures >= 3 && !stopped) {
          toast.error("The call connection could not be established. Please try again.");
          void hangup();
          return;
        }
      }
      if (!stopped) timer = window.setTimeout(() => void poll(), 700);
    };
    const connectionTimeout = window.setTimeout(() => {
      if (pcRef.current === pc && pc.connectionState !== "connected") {
        toast.error("The call could not connect. Try another network; some networks require a call relay.");
        void hangup();
      }
    }, 60_000);
    stopSignalsRef.current = () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(connectionTimeout);
    };
    void poll();
  }

  async function startCall(otherId: string, conversationId: string | null, kind: "voice" | "video") {
    if (activeRef.current || busyRef.current) return;
    changeBusy(true);
    setMediaError(null);
    let local: MediaStream | null = null;
    try {
      local = await requestLocalMedia(kind);
      const { data: call, error } = await supabase
        .from("calls")
        .insert({ caller_id: userId, callee_id: otherId, conversation_id: conversationId, kind })
        .select()
        .single();
      if (error || !call) {
        toast.error(error?.message ?? "Could not start call");
        local.getTracks().forEach((track) => track.stop());
        return;
      }
      update({ call, role: "caller", phase: "ringing", local, remote: null });
      await setupPeer(call, "caller", local);
      await send({ type: "ready" });
    } catch (error) {
      local?.getTracks().forEach((track) => track.stop());
      const current = readActive();
      if (current) {
        await supabase.from("calls").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", current.call.id);
        cleanup();
        toast.error("Could not open the call connection. Check your network and try again.");
      } else {
        const message = callMediaErrorMessage(error);
        setMediaError(message);
        toast.error(message, { duration: 8000 });
      }
    } finally {
      changeBusy(false);
    }
  }

  async function accept() {
    const current = activeRef.current;
    if (!current || current.role !== "callee" || busyRef.current) return;
    changeBusy(true);
    setMediaError(null);
    let local: MediaStream | null = null;
    try {
      local = await requestLocalMedia(current.call.kind === "video" ? "video" : "voice");
      if (activeRef.current?.call.id !== current.call.id) {
        local.getTracks().forEach((track) => track.stop());
        return;
      }
      const { data: acceptedCall, error } = await supabase
        .from("calls")
        .update({ status: "accepted", answered_at: new Date().toISOString() })
        .eq("id", current.call.id)
        .eq("status", "ringing")
        .select()
        .single();
      if (error || !acceptedCall) throw new Error("This call is no longer available");
      if (readActive()?.call.id !== current.call.id) {
        local.getTracks().forEach((track) => track.stop());
        return;
      }
      update({ ...current, call: acceptedCall, phase: "connecting", local });
      await setupPeer(current.call, "callee", local);
      await send({ type: "ready" });
    } catch (error) {
      local?.getTracks().forEach((track) => track.stop());
      if (error instanceof Error && error.message === "This call is no longer available") {
        toast.error(error.message);
        cleanup();
      } else if (activeRef.current?.call.id === current.call.id && activeRef.current?.phase === "ringing") {
        const message = callMediaErrorMessage(error);
        setMediaError(message);
        toast.error(message, { duration: 8000 });
      } else {
        toast.error("Could not open the call connection. Please try again.");
        void hangup();
      }
    } finally {
      changeBusy(false);
    }
  }

  async function hangup() {
    const current = activeRef.current;
    if (!current) return;
    const status = current.phase === "ringing" ? (current.role === "callee" ? "declined" : "missed") : "ended";
    cleanup();
    try {
      await send({ type: "hangup" }, current.call.id);
    } catch { /* The stored call status also notifies the other participant. */ }
    const { error } = await supabase.from("calls").update({ status, ended_at: new Date().toISOString() }).eq("id", current.call.id);
    if (error) toast.error("Could not save the ended call. Check your connection.");
  }

  function toggleMute() {
    const track = localRef.current?.getAudioTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return !track.enabled;
  }

  function toggleCamera() {
    const track = localRef.current?.getVideoTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return !track.enabled;
  }

  useEffect(() => {
    const channel = supabase
      .channel(`calls-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "calls", filter: `callee_id=eq.${userId}` }, ({ new: row }) => {
        const call = row as Call;
        if (activeRef.current) {
          void supabase.from("calls").update({ status: "missed", ended_at: new Date().toISOString() }).eq("id", call.id);
          return;
        }
        update({ call, role: "callee", phase: "ringing", local: null, remote: null });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "calls" }, ({ new: row }) => {
        const call = row as Call;
        const current = activeRef.current;
        if (!current || current.call.id !== call.id) return;
        if (["declined", "missed", "ended"].includes(call.status)) {
          if (call.status === "declined" && current.role === "caller") toast("Call declined");
          cleanup();
        } else if (call.status === "accepted" && current.role === "caller") {
          update({ ...current, call, phase: "connecting" });
        }
      })
      .subscribe();
    // HTTPS fallback also delivers incoming calls and remote hangups without Realtime.
    let stopped = false;
    let timer: number | undefined;
    const pollCalls = async () => {
      try {
        const current = activeRef.current;
        if (current) {
          const { data } = await supabase.from("calls").select("*").eq("id", current.call.id).single();
          if (!stopped && data && activeRef.current?.call.id === data.id) {
            if (["declined", "missed", "ended"].includes(data.status)) cleanup();
            else if (data.status === "accepted" && current.phase === "ringing" && current.role === "caller") {
              update({ ...current, call: data, phase: "connecting" });
            }
          }
        } else if (!busyRef.current) {
          const { data } = await supabase.from("calls").select("*").eq("callee_id", userId)
            .eq("status", "ringing").gte("created_at", new Date(Date.now() - 45_000).toISOString())
            .order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (!stopped && data && !activeRef.current && !busyRef.current) {
            update({ call: data, role: "callee", phase: "ringing", local: null, remote: null });
          }
        }
      } catch {
        // Retry a temporary network outage without an unhandled rejection.
      } finally {
        if (!stopped) timer = window.setTimeout(() => void pollCalls(), 2_000);
      }
    };
    void pollCalls();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      void supabase.removeChannel(channel);
      cleanup();
    };
  }, [userId, update, cleanup]);

  useEffect(() => {
    if (!active || active.phase !== "ringing" || active.role !== "caller") return;
    const timer = window.setTimeout(() => void hangup(), 45_000);
    return () => window.clearTimeout(timer);
  }, [active?.call.id, active?.phase, active?.role]);

  return (
    <CallContext.Provider value={{ active, busy, mediaError, startCall, accept, hangup, toggleMute, toggleCamera, clearMediaError: () => setMediaError(null) }}>
      {children}
    </CallContext.Provider>
  );
}

export function useCallHistory(userId: string | null) {
  return useQuery({
    queryKey: ["calls", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calls")
        .select("*")
        .or(`caller_id.eq.${userId},callee_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      const ids = [...new Set((data ?? []).flatMap((call) => [call.caller_id, call.callee_id]))];
      const { data: people } = ids.length
        ? await supabase.from("profiles").select("*").in("id", ids)
        : { data: [] };
      const map = new Map((people ?? []).map((person) => [person.id, person]));
      return (data ?? []).map((call) => ({
        call,
        other: map.get(call.caller_id === userId ? call.callee_id : call.caller_id),
      }));
    },
  });
}
