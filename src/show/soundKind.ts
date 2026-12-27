import type { UserSlotName } from './userCatalog';

export type SoundKind = 'song' | 'solo' | 'clear';
export type ShowBand = SoundKind | 'other';

const PREFIX: Record<SoundKind, string> = {
  song: 'M ',
  solo: 'S ',
  clear: 'C ',
};

export function soundKindFromName(name: string): SoundKind | null {
  if (name.startsWith('M ')) return 'song';
  if (name.startsWith('S ')) return 'solo';
  if (name.startsWith('C ')) return 'clear';
  return null;
}

export function displaySoundName(name: string): string {
  return soundKindFromName(name) ? name.slice(2) : name;
}

export function prefixedUserName(kind: SoundKind, displayName: string): string {
  const trimmed = displayName.trim();
  if (trimmed.length === 0) {
    throw new Error('displayName must not be empty');
  }
  const body = trimmed.slice(0, 14);
  return `${PREFIX[kind]}${body}`.slice(0, 16);
}

export function bandUserSlots(
  entries: readonly UserSlotName[],
): Record<ShowBand, UserSlotName[]> {
  const bands: Record<ShowBand, UserSlotName[]> = {
    song: [],
    solo: [],
    clear: [],
    other: [],
  };
  for (const entry of entries) {
    const kind = soundKindFromName(entry.name);
    bands[kind ?? 'other'].push(entry);
  }
  return bands;
}