export interface EffectsMix {
  pcm1: number;
  pcm2: number;
  modeling: number;
}

export function clampMix(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function snapshotIsSilent(snapshot: EffectsMix): boolean {
  return snapshot.pcm1 === 0 && snapshot.pcm2 === 0 && snapshot.modeling === 0;
}

export function scaleEffectsMix(snapshot: EffectsMix, fader: number): EffectsMix {
  const amount = clampMix(fader);
  if (snapshotIsSilent(snapshot)) return { pcm1: 0, pcm2: 0, modeling: 0 };
  return {
    pcm1: snapshot.pcm1 === 0 ? 0 : clampMix((snapshot.pcm1 * amount) / 100),
    pcm2: snapshot.pcm2 === 0 ? 0 : clampMix((snapshot.pcm2 * amount) / 100),
    modeling: snapshot.modeling === 0 ? 0 : clampMix((snapshot.modeling * amount) / 100),
  };
}

export function effectsFaderFromLevels(snapshot: EffectsMix, current: EffectsMix): number {
  if (snapshotIsSilent(snapshot)) return 0;
  const pairs: Array<[number, number]> = [
    [snapshot.pcm1, current.pcm1],
    [snapshot.pcm2, current.pcm2],
    [snapshot.modeling, current.modeling],
  ];
  const ratios = pairs
    .filter(([base]) => base > 0)
    .map(([base, level]) => (clampMix(level) / base) * 100);
  if (ratios.length === 0) return 0;
  return clampMix(ratios.reduce((sum, value) => sum + value, 0) / ratios.length);
}
