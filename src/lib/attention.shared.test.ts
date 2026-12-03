import { describe, expect, test } from "bun:test";
import { markAttentionSeen, shouldNotifyHandoff } from "./attention.shared";

describe("attention", () => {
  test("só humano never emits individual handoff alerts", () => {
    expect(shouldNotifyHandoff("bot", "humano", true, false)).toBe(false);
  });
  test("an already human session cannot emit a new handoff", () => {
    expect(shouldNotifyHandoff("humano", "humano", false, false)).toBe(false);
    expect(shouldNotifyHandoff(undefined, "humano", false, false)).toBe(false);
  });
  test("a real handoff notifies, staff assignment does not", () => {
    expect(shouldNotifyHandoff("bot", "humano", false, false)).toBe(true);
    expect(shouldNotifyHandoff("bot", "humano", false, true)).toBe(false);
  });
  test("mark all seen also clears triages when sessions are already read", async () => {
    const sessionWrites: string[] = [];
    const triageWrites: string[] = [];
    const cutoff = "2026-12-03T15:37:00.000Z";
    const count = await markAttentionSeen([
      { id: "read", last_message_at: "2026-12-01T00:00:00.000Z", staff_seen_at: "2026-12-02T00:00:00.000Z" },
      { id: "unread", last_message_at: "2026-12-03T15:36:00.000Z", staff_seen_at: null },
    ], cutoff, async (row, at) => { sessionWrites.push(row.id); expect(at).toBe(cutoff); }, async (ids, at) => { triageWrites.push(...ids); expect(at).toBe(cutoff); });
    expect(count).toBe(1);
    expect(sessionWrites).toEqual(["unread"]);
    expect(triageWrites).toEqual(["read", "unread"]);
  });
});