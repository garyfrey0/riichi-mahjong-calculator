import { isHonor, isSuited } from './tiles';

export type MentsuType = 'sequence' | 'triplet' | 'quad';

export interface Mentsu {
  type: MentsuType;
  tiles: number[];
  open: boolean;
}

export type WaitType = 'tanki' | 'shanpon' | 'kanchan' | 'penchan' | 'ryanmen';

export interface StandardDecomposition {
  type: 'standard';
  mentsu: Mentsu[];   // always 4 (includes open melds)
  pair: number;       // encoded tile value of the pair
  waitType: WaitType;
}

export interface ChitoiDecomposition {
  type: 'chiitoi';
  pairs: number[];    // 7 distinct tile values
}

export interface KokushiDecomposition {
  type: 'kokushi';
  pairTile: number;
  waitType: 'tanki' | 'kokushi13';
}

export type Decomposition = StandardDecomposition | ChitoiDecomposition | KokushiDecomposition;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function removeOne(arr: number[], val: number): number[] | null {
  const idx = arr.indexOf(val);
  if (idx === -1) return null;
  const copy = arr.slice();
  copy.splice(idx, 1);
  return copy;
}

function removeAll(arr: number[], ...vals: number[]): number[] | null {
  let cur: number[] | null = arr;
  for (const v of vals) {
    cur = removeOne(cur, v);
    if (!cur) return null;
  }
  return cur;
}

function countOf(arr: number[], val: number): number {
  return arr.filter(x => x === val).length;
}

// ---------------------------------------------------------------------------
// Standard decomposition (4 mentsu + 1 pair)
// ---------------------------------------------------------------------------

function findMentsuGroups(
  sorted: number[],
  needed: number
): number[][][] {
  // Returns arrays of groups (each group is an array of tile values [a,b,c])
  if (needed === 0) return sorted.length === 0 ? [[]] : [];
  if (sorted.length < needed * 3) return [];

  const first = sorted[0];
  const results: number[][][] = [];

  // Try triplet
  const afterTriplet = removeAll(sorted, first, first, first);
  if (afterTriplet !== null) {
    for (const rest of findMentsuGroups(afterTriplet, needed - 1)) {
      results.push([[first, first, first], ...rest]);
    }
  }

  // Try sequence (suited tiles only, and first tile can't be 8 or 9 of suit)
  if (isSuited(first)) {
    const b = first + 1;
    const c = first + 2;
    // Ensure same suit (no cross-suit sequences)
    if (Math.floor((first - 1) / 10) === Math.floor((b - 1) / 10) &&
        Math.floor((first - 1) / 10) === Math.floor((c - 1) / 10)) {
      const afterSeq = removeAll(sorted, first, b, c);
      if (afterSeq !== null) {
        for (const rest of findMentsuGroups(afterSeq, needed - 1)) {
          results.push([[first, b, c], ...rest]);
        }
      }
    }
  }

  return results;
}

function detectWait(
  closedMentsu: number[][],
  pair: number,
  winTile: number
): WaitType {
  // Check pair first (tanki)
  if (pair === winTile) return 'tanki';

  // Find which mentsu contains the win tile
  for (const group of closedMentsu) {
    if (!group.includes(winTile)) continue;
    if (group[0] === group[1]) {
      // Triplet — shanpon (win tile completed a pair into triplet)
      return 'shanpon';
    }
    // Sequence
    const [a, b, c] = group;
    if (winTile === b) return 'kanchan';
    if (winTile === a) {
      // Penchan if the sequence ends at rank 9 (c % 10 === 9)
      return c % 10 === 9 ? 'penchan' : 'ryanmen';
    }
    // winTile === c
    return a % 10 === 1 ? 'penchan' : 'ryanmen';
  }

  // Fallback (shouldn't happen with a valid hand)
  return 'tanki';
}

function standardDecompositions(
  closedTiles: number[], // sorted, includes win tile
  openMentsu: Mentsu[],
  winTile: number
): StandardDecomposition[] {
  const needed = 4 - openMentsu.length;
  const results: StandardDecomposition[] = [];

  // Try every unique tile as the pair
  const tried = new Set<number>();
  for (const tile of closedTiles) {
    if (tried.has(tile)) continue;
    tried.add(tile);

    if (countOf(closedTiles, tile) < 2) continue;
    const afterPair = removeAll(closedTiles, tile, tile)!;

    for (const groups of findMentsuGroups(afterPair, needed)) {
      const closedMentsu: Mentsu[] = groups.map(g => ({
        type: g[0] === g[1] ? 'triplet' : 'sequence',
        tiles: g,
        open: false,
      }));
      const waitType = detectWait(groups, tile, winTile);
      results.push({
        type: 'standard',
        mentsu: [...closedMentsu, ...openMentsu],
        pair: tile,
        waitType,
      });
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// Chiitoi (seven pairs)
// ---------------------------------------------------------------------------

function chitoiDecomposition(
  closedTiles: number[],
  winTile: number
): ChitoiDecomposition | null {
  // Must have exactly 14 closed tiles forming 7 distinct pairs
  if (closedTiles.length !== 14) return null;
  const counts = new Map<number, number>();
  for (const t of closedTiles) counts.set(t, (counts.get(t) ?? 0) + 1);
  const pairs: number[] = [];
  for (const [tile, count] of counts) {
    if (count !== 2) return null;
    pairs.push(tile);
  }
  if (pairs.length !== 7) return null;
  if (!pairs.includes(winTile)) return null;
  return { type: 'chiitoi', pairs };
}

// ---------------------------------------------------------------------------
// Kokushi musou (thirteen orphans)
// ---------------------------------------------------------------------------

const KOKUSHI_TILES = [1, 9, 11, 19, 21, 29, 31, 32, 33, 34, 35, 36, 37];

function kokushiDecomposition(
  closedTiles: number[],
  winTile: number
): KokushiDecomposition | null {
  if (closedTiles.length !== 14) return null;
  const counts = new Map<number, number>();
  for (const t of closedTiles) counts.set(t, (counts.get(t) ?? 0) + 1);

  for (const kt of KOKUSHI_TILES) {
    if (!counts.has(kt) || counts.get(kt)! < 1) return null;
  }

  // Either has one pair among kokushi tiles (tanki wait)
  // or the win tile is any of the 13 terminals/honors (13-way wait)
  const pairedTile = [...counts.entries()].find(
    ([tile, cnt]) => KOKUSHI_TILES.includes(tile) && cnt >= 2
  );

  if (pairedTile) {
    return { type: 'kokushi', pairTile: pairedTile[0], waitType: 'tanki' };
  }
  // All 13 unique — 13-way wait
  return { type: 'kokushi', pairTile: winTile, waitType: 'kokushi13' };
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

export function decompose(
  closedTiles: number[],   // sorted, includes win tile
  openMentsu: Mentsu[],
  winTile: number
): Decomposition[] {
  const results: Decomposition[] = [];

  // Standard
  results.push(...standardDecompositions(closedTiles, openMentsu, winTile));

  // Chiitoi (only valid for fully closed hands)
  if (openMentsu.length === 0) {
    const ct = chitoiDecomposition(closedTiles, winTile);
    if (ct) results.push(ct);
  }

  // Kokushi (only valid for fully closed hands)
  if (openMentsu.length === 0) {
    const ko = kokushiDecomposition(closedTiles, winTile);
    if (ko) results.push(ko);
  }

  return results;
}
