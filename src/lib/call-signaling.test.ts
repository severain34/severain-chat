import { describe, expect, test } from "bun:test";
import { createSignalInbox } from "./call-signaling";

describe("durable call signaling", () => {
  test("a delayed offer is read once even when subsequent polls return it again", async () => {
    const handled: string[] = [];
    const inbox = createSignalInbox(async (signal) => { handled.push(signal.type); });
    await inbox("stored-offer", { type: "offer", sdp: { type: "offer", sdp: "v=0" } });
    await inbox("stored-offer", { type: "offer", sdp: { type: "offer", sdp: "v=0" } });
    expect(handled).toEqual(["offer"]);
  });
  test("offer and ICE are applied in order", async () => {
    const handled: string[] = [];
    const inbox = createSignalInbox(async (signal) => { await Promise.resolve(); handled.push(signal.type); });
    await Promise.all([
      inbox("offer", { type: "offer", sdp: { type: "offer", sdp: "v=0" } }),
      inbox("ice", { type: "ice", candidate: { candidate: "candidate:1" } }),
    ]);
    expect(handled).toEqual(["offer", "ice"]);
  });
  test("invalid call messages are ignored", async () => {
    const handled: string[] = [];
    const inbox = createSignalInbox(async (signal) => { handled.push(signal.type); });
    await inbox("bad", { type: "offer", sdp: "not a description" });
    expect(handled).toEqual([]);
  });
});