export interface OfflineCheckinItem {
  scheduledAt: string;
  status: 'pending' | 'completed' | 'missed';
  note?: string;
  synced: boolean;
}

export function enqueueOfflineCheckin(
  queue: readonly OfflineCheckinItem[],
  item: Omit<OfflineCheckinItem, 'synced'>,
): OfflineCheckinItem[] {
  const idx = queue.findIndex((q) => q.scheduledAt === item.scheduledAt);
  const next: OfflineCheckinItem = { ...item, synced: false };
  if (idx >= 0) {
    return queue.map((q, i) => (i === idx ? next : q));
  }
  return [...queue, next];
}
