/** Rules shared by live notifications and the attention queue. */
export function shouldNotifyHandoff(previousMode: string | undefined, newMode: string | undefined, globallyPaused: boolean, manuallyAssigned: boolean): boolean {
  return !globallyPaused && !manuallyAssigned && previousMode !== undefined && previousMode !== "humano" && newMode === "humano";
}

export type SeenSession = { id: string; last_message_at: string | null; staff_seen_at: string | null };

export async function markAttentionSeen(
  sessions: SeenSession[],
  cutoff: string,
  writeSession: (row: SeenSession, seenAt: string) => Promise<void>,
  writeTriages: (ids: string[], cutoff: string) => Promise<void>,
): Promise<number> {
  let updated = 0;
  for (const row of sessions) {
    if (row.staff_seen_at && row.last_message_at && row.staff_seen_at >= row.last_message_at) continue;
    const seenAt = row.last_message_at && row.last_message_at > cutoff ? row.last_message_at : cutoff;
    await writeSession(row, seenAt);
    updated++;
  }
  for (let i = 0; i < sessions.length; i += 200) {
    await writeTriages(sessions.slice(i, i + 200).map(row => row.id), cutoff);
  }
  return updated;
}