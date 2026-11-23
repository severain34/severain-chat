import { z } from "zod";

const description = z.object({ type: z.enum(["offer", "answer"]), sdp: z.string() });
export const callSignalSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("offer"), sdp: description }),
  z.object({ type: z.literal("answer"), sdp: description }),
  z.object({ type: z.literal("ice"), candidate: z.object({
    candidate: z.string().optional(), sdpMid: z.string().nullable().optional(),
    sdpMLineIndex: z.number().nullable().optional(), usernameFragment: z.string().nullable().optional(),
  }) }),
  z.object({ type: z.literal("hangup") }),
]);

export type CallSignal = z.infer<typeof callSignalSchema>;

// SDP and ICE are processed serially, including when a later poll overlaps a slow operation.
export function createSignalInbox(handle: (signal: CallSignal) => Promise<void>) {
  const seen = new Set<string>();
  let queue = Promise.resolve();
  return (id: string, payload: unknown) => {
    if (seen.has(id)) return queue;
    const parsed = callSignalSchema.safeParse(payload);
    if (!parsed.success) return queue;
    seen.add(id);
    queue = queue.then(() => handle(parsed.data));
    return queue;
  };
}