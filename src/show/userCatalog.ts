export interface UserSlotName {
  slot: number;
  name: string;
}

export function namedUserSlots(entries: readonly UserSlotName[]): UserSlotName[] {
  return entries
    .map((entry) => ({ slot: entry.slot, name: entry.name.trim() }))
    .filter((entry) => entry.name.length > 0);
}

export function firstEmptyUserSlot(entries: readonly UserSlotName[]): number | null {
  const empty = entries.find((entry) => entry.name.trim().length === 0);
  return empty ? empty.slot : null;
}
