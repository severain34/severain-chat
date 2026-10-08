import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Call = Tables<"calls">;
type Role = "caller" | "callee";
type Signal =
  | { type: "ready" }
  | { type: "offer"; sdp: RTCSessionDescriptionInit }
  | { type: "answer"; sdp: RTCSessionDescriptionInit }
  | { type: "ice"; candidate: RTCIceCandidateInit }
  | { type: "hangup" };

export type ActiveCall = {
  call: Call;
  role: Role;
  phase: "ringing" | "connecting" | "live";
  local: MediaStream | null;
  remote: MediaStream | null;
};

type Ctx = {
  active: ActiveCall | null;
  startCall: (otherId: string, conversationId: string | null, kind: "voice" | "video") => Promise<void>;
  accept: () => Promise<void>;
  hangup: () => Promise<void>;
  toggleMute: () => boolean;
  toggleCamera: () => boolean;
};

const CallContext = createContext<Ctx | null>(null);

// NOTE: In production, you should fetch these from a secure endpoint (e.g., Supabase Edge Function)
// that returns time-limited credentials for a TURN service like Twilio or Metered.ca.
const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    // Add TURN servers here for production reliability
  ],
};

export function useCalls() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useCalls must be used inside CallProvider");
  return ctx;
}

export function CallProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [active, setActive] = useState<ActiveCall | null>(null);
  const activeRef = useRef<ActiveCall | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const chanRef = useRef<RealtimeChannel | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);

  const update = useCallback((next: ActiveCall | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
    }
    pcRef.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    if (chanRef.current) void supabase.removeChannel(chanRef.current);
    chanRef.current = null;
    pendingIce.current = [];
    update(null);
  }, [update]);

  const send = (signal: Signal) =>
    void chanRef.current?.send({ type: "broadcast", event: "signal", payload: { from: userId, signal } });

  async function setupPeer(call: Call, role: Role) {
    try {
      const local = await navigator.mediaDevices.getUserMedia({ 
        audio: true, 
        video: call.kind === "video" 
      });
      localRef.current = local;
      
      const pc = new RTCPeerConnection(ICE_CONFIG);
      pcRef.current = pc;
      
      local.getTracks().forEach((t) => pc.addTrack(t, local));
      
      pc.ontrack = (e) => {
        const remoteStream = e.streams[0] || new MediaStream([e.track]);
        const cur = activeRef.current;
        if (cur) {
          update({ ...cur, remote: remoteStream, phase: "live" });
        }
      };

      pc.onicecandidate = (e) => {
        if (e.candidate) send({ type: "ice", candidate: e.candidate.toJSON() });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") {
          toast.error("Call connection failed");
          void hangup();
        }
      };

      const channel = supabase.channel(`call-${call.id}`, { config: { broadcast: { self: false } } });
      chanRef.current = channel;
      
      channel.on("broadcast", { event: "signal" }, async ({ payload }) => {
        const { from, signal } = payload as { from: string; signal: Signal };
        if (from === userId || !pcRef.current) return;
        const peer = pcRef.current;

        try {
          if (signal.type === "ready" && role === "caller") {
            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);
            send({ type: "offer", sdp: offer });
          } else if (signal.type === "offer" && role === "callee") {
            await peer.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            send({ type: "answer", sdp: answer });
            
            // Process queued candidates
            for (const c of pendingIce.current) {
              await peer.addIceCandidate(new RTCIceCandidate(c));
            }
            pendingIce.current = [];
          } else if (signal.type === "answer" && role === "caller") {
            await peer.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            for (const c of pendingIce.current) {
              await peer.addIceCandidate(new RTCIceCandidate(c));
            }
            pendingIce.current = [];
          } else if (signal.type === "ice") {
            if (peer.remoteDescription) {
              await peer.addIceCandidate(new RTCIceCandidate(signal.candidate));
            } else {
              pendingIce.current.push(signal.candidate);
            }
          } else if (signal.type === "hangup") {
            cleanup();
          }
        } catch (err) {
          console.error("Signaling error:", err);
        }
      });

      await new Promise<void>((resolve) => channel.subscribe((s) => s === "SUBSCRIBED" && resolve()));
      return local;
    } catch (err) {
      console.error("Setup peer error:", err);
      throw err;
    }
  }

  async function startCall(otherId: string, conversationId: string | null, kind: "voice" | "video") {
    if (activeRef.current) return;
    const { data: call, error } = await supabase
      .from("calls")
      .insert({ caller_id: userId, callee_id: otherId, conversation_id: conversationId, kind })
      .select()
      .single();
    if (error || !call) {
      toast.error(error?.message ?? "Could not start call");
      return;
    }
    update({ call, role: "caller", phase: "ringing", local: null, remote: null });
    try {
      const local = await setupPeer(call, "caller");
      const cur = activeRef.current;
      if (cur) update({ ...cur, local });
    } catch {
      toast.error("Allow microphone/camera access to call");
      await supabase.from("calls").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", call.id);
      cleanup();
    }
  }

  async function accept() {
    const cur = activeRef.current;
    if (!cur || cur.role !== "callee") return;
    await supabase.from("calls").update({ status: "accepted", answered_at: new Date().toISOString() }).eq("id", cur.call.id);
    update({ ...cur, phase: "connecting" });
    try {
      const local = await setupPeer(cur.call, "callee");
      const now = activeRef.current;
      if (now) update({ ...now, local });
      send({ type: "ready" });
    } catch {
      toast.error("Allow microphone/camera access to answer");
      void hangup();
    }
  }

  async function hangup() {
    const cur = activeRef.current;
    if (!cur) return;
    const status =
      cur.phase === "ringing" ? (cur.role === "callee" ? "declined" : "missed") : "ended";
    send({ type: "hangup" });
    await supabase.from("calls").update({ status, ended_at: new Date().toISOString() }).eq("id", cur.call.id);
    cleanup();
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
        const cur = activeRef.current;
        if (!cur || cur.call.id !== call.id) return;
        if (["declined", "missed", "ended"].includes(call.status)) {
          if (call.status === "declined" && cur.role === "caller") toast("Call declined");
          cleanup();
        } else if (call.status === "accepted" && cur.role === "caller") {
          update({ ...cur, call, phase: "connecting" });
        }
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [userId, update, cleanup]);

  useEffect(() => {
    if (!active || active.phase !== "ringing" || active.role !== "caller") return;
    const t = window.setTimeout(() => void hangup(), 45_000);
    return () => window.clearTimeout(t);
  }, [active?.call.id, active?.phase]);

  return (
    <CallContext.Provider value={{ active, startCall, accept, hangup, toggleMute, toggleCamera }}>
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
      const ids = [...new Set((data ?? []).flatMap((c) => [c.caller_id, c.callee_id]))];
      const { data: people } = ids.length
        ? await supabase.from("profiles").select("*").in("id", ids)
        : { data: [] };
      const map = new Map((people ?? []).map((p) => [p.id, p]));
      return (data ?? []).map((call) => ({
        call,
        other: map.get(call.caller_id === userId ? call.callee_id : call.caller_id),
      }));
    },
  });
}
