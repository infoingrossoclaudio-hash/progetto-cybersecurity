/**
 * Pure deterministic Mulberry32 PRNG helpers.
 * Every helper takes the current uint32 state and returns [result, nextState].
 */

export function normalizeSeed(seed: number | string): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const u = seed >>> 0;
    return u === 0 ? 1 : u;
  }
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export function nextFloat(rngState: number): [number, number] {
  let t = (rngState + 0x6d2b79f5) | 0;
  const nextState = t >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, nextState];
}

export function nextInt(rngState: number, maxExclusive: number): [number, number] {
  if (maxExclusive <= 0) {
    throw new Error(`nextInt requires maxExclusive > 0, got ${maxExclusive}`);
  }
  const [f, next] = nextFloat(rngState);
  return [Math.floor(f * maxExclusive), next];
}

export function shuffle<T>(rngState: number, items: readonly T[]): [T[], number] {
  const arr = [...items];
  let state = rngState;
  for (let i = arr.length - 1; i > 0; i--) {
    let idx: number;
    [idx, state] = nextInt(state, i + 1);
    const tmp = arr[i];
    arr[i] = arr[idx];
    arr[idx] = tmp;
  }
  return [arr, state];
}

export function choice<T>(rngState: number, items: readonly T[]): [T, number] {
  if (items.length === 0) {
    throw new Error('choice called on empty array');
  }
  const [idx, next] = nextInt(rngState, items.length);
  return [items[idx], next];
}

export function sample<T>(rngState: number, items: readonly T[], count: number): [T[], number] {
  const [shuffled, next] = shuffle(rngState, items);
  return [shuffled.slice(0, Math.min(count, shuffled.length)), next];
}
