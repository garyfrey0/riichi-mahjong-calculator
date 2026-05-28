import {
  isHonor, isSuited, isTerminal, isTerminalOrHonor, isDragon, isWind, isGreen,
} from './tiles';
import {
  StandardDecomposition, ChitoiDecomposition, KokushiDecomposition,
  Decomposition, Mentsu,
} from './decompose';
import { GameContext } from './index';

export interface YakuResult {
  name: string;
  han: number;      // han value (open hand value if different below)
  openHan?: number; // if undefined, yaku is closed-only
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function allTiles(d: StandardDecomposition): number[] {
  return [...d.mentsu.flatMap(m => m.tiles), d.pair, d.pair];
}

function closedMentsu(d: StandardDecomposition): Mentsu[] {
  return d.mentsu.filter(m => !m.open);
}

function isOpen(d: StandardDecomposition): boolean {
  return d.mentsu.some(m => m.open);
}

function allSameSuit(tiles: number[]): boolean {
  const suits = new Set(tiles.map(t => Math.floor(t / 10)));
  return suits.size === 1;
}

function mentsuContains(m: Mentsu, rank: number, suit10: number): boolean {
  return m.tiles.some(t => t === suit10 + rank);
}

// Check if a standard decomposition has any yakuhai (value tile sets)
function dragonTriplets(d: StandardDecomposition): number[] {
  return d.mentsu
    .filter(m => m.type === 'triplet' || m.type === 'quad')
    .map(m => m.tiles[0])
    .filter(isDragon);
}

function windTriplets(d: StandardDecomposition): number[] {
  return d.mentsu
    .filter(m => m.type === 'triplet' || m.type === 'quad')
    .map(m => m.tiles[0])
    .filter(isWind);
}

// ---------------------------------------------------------------------------
// Yaku detection — standard hand
// ---------------------------------------------------------------------------

function detectStandardYaku(
  d: StandardDecomposition,
  ctx: GameContext,
  winTile: number
): YakuResult[] {
  const yaku: YakuResult[] = [];
  const open = isOpen(d);
  const tiles = allTiles(d);

  // Riichi
  if (ctx.riichi && !open) {
    yaku.push({ name: 'Riichi', han: 1 });
    if (ctx.ippatsu) yaku.push({ name: 'Ippatsu', han: 1 });
  }
  if (ctx.doubleRiichi && !open) {
    yaku.push({ name: 'Double Riichi', han: 2 });
    if (ctx.ippatsu) yaku.push({ name: 'Ippatsu', han: 1 });
  }

  // Menzen Tsumo
  if (ctx.tsumo && !open) {
    yaku.push({ name: 'Menzen Tsumo', han: 1 });
  }

  // Tanyao (all simples — no terminals or honors)
  if (tiles.every(t => !isTerminalOrHonor(t))) {
    yaku.push({ name: 'Tanyao', han: 1, openHan: 1 });
  }

  // Pinfu (all sequences, pair not yakuhai, ryanmen wait, closed only)
  if (!open && d.waitType === 'ryanmen') {
    const allSeq = closedMentsu(d).every(m => m.type === 'sequence');
    if (allSeq) {
      const pair = d.pair;
      const pairIsYakuhai =
        isDragon(pair) ||
        pair === 30 + ctx.seatWind ||
        pair === 30 + ctx.roundWind;
      if (!pairIsYakuhai) {
        yaku.push({ name: 'Pinfu', han: 1 });
      }
    }
  }

  // Iipeiko (two identical sequences, closed only)
  if (!open) {
    const seqs = closedMentsu(d).filter(m => m.type === 'sequence');
    const seqKeys = seqs.map(s => s.tiles.join(','));
    const dupes = seqKeys.filter((k, i) => seqKeys.indexOf(k) !== i);
    if (dupes.length >= 1) {
      yaku.push({ name: 'Iipeiko', han: 1 });
    }
  }

  // Ryanpeiko (two sets of identical sequences, closed only)
  if (!open) {
    const seqs = closedMentsu(d).filter(m => m.type === 'sequence');
    const seqKeys = seqs.map(s => s.tiles.join(','));
    const counts = new Map<string, number>();
    for (const k of seqKeys) counts.set(k, (counts.get(k) ?? 0) + 1);
    const pairs = [...counts.values()].filter(v => v >= 2).length;
    if (pairs >= 2) {
      // Remove iipeiko if present, replace with ryanpeiko
      const iiIdx = yaku.findIndex(y => y.name === 'Iipeiko');
      if (iiIdx !== -1) yaku.splice(iiIdx, 1);
      yaku.push({ name: 'Ryanpeiko', han: 3 });
    }
  }

  // Yakuhai (value tiles: dragons + seat/round wind)
  for (const t of dragonTriplets(d)) {
    const names: Record<number, string> = { 35: 'Haku', 36: 'Hatsu', 37: 'Chun' };
    yaku.push({ name: names[t], han: 1, openHan: 1 });
  }
  for (const t of windTriplets(d)) {
    const rank = t - 30;
    if (rank === ctx.seatWind) {
      yaku.push({ name: 'Seat Wind', han: 1, openHan: 1 });
    }
    if (rank === ctx.roundWind) {
      yaku.push({ name: 'Round Wind', han: 1, openHan: 1 });
    }
  }

  // Chanta (at least one terminal/honor in every group, closed or open)
  {
    const allGroups = [...d.mentsu, { tiles: [d.pair, d.pair] } as Mentsu];
    const hasTermOrHonor = allGroups.every(m => m.tiles.some(isTerminalOrHonor));
    const hasSeq = d.mentsu.some(m => m.type === 'sequence');
    if (hasTermOrHonor && hasSeq) {
      yaku.push({ name: 'Chanta', han: 2, openHan: 1 });
    }
  }

  // Junchan (chanta with sequences and only terminals, no honors)
  {
    const allGroups = [...d.mentsu, { tiles: [d.pair, d.pair] } as Mentsu];
    const allTerminal = allGroups.every(m => m.tiles.some(isTerminal));
    const noHonor = tiles.every(t => !isHonor(t));
    const hasSeq = d.mentsu.some(m => m.type === 'sequence');
    if (allTerminal && noHonor && hasSeq) {
      // Remove chanta if present
      const chantaIdx = yaku.findIndex(y => y.name === 'Chanta');
      if (chantaIdx !== -1) yaku.splice(chantaIdx, 1);
      yaku.push({ name: 'Junchan', han: 3, openHan: 2 });
    }
  }

  // Ittsu / Pure Straight (1-2-3, 4-5-6, 7-8-9 of same suit)
  {
    const seqs = d.mentsu.filter(m => m.type === 'sequence');
    for (const suitBase of [0, 10, 20]) {
      const has123 = seqs.some(s => s.tiles[0] === suitBase + 1);
      const has456 = seqs.some(s => s.tiles[0] === suitBase + 4);
      const has789 = seqs.some(s => s.tiles[0] === suitBase + 7);
      if (has123 && has456 && has789) {
        yaku.push({ name: 'Ittsu', han: 2, openHan: 1 });
        break;
      }
    }
  }

  // Sanshoku Doujun (same sequence in all 3 suits)
  {
    const seqs = d.mentsu.filter(m => m.type === 'sequence');
    const manSeqs = seqs.filter(s => s.tiles[0] <= 9).map(s => s.tiles[0]);
    const pinSeqs = seqs.filter(s => s.tiles[0] >= 11 && s.tiles[0] <= 19).map(s => s.tiles[0] - 10);
    const souSeqs = seqs.filter(s => s.tiles[0] >= 21 && s.tiles[0] <= 29).map(s => s.tiles[0] - 20);
    for (const r of manSeqs) {
      if (pinSeqs.includes(r) && souSeqs.includes(r)) {
        yaku.push({ name: 'Sanshoku Doujun', han: 2, openHan: 1 });
        break;
      }
    }
  }

  // Sanshoku Doukou (same triplet in all 3 suits)
  {
    const trips = d.mentsu.filter(m => m.type === 'triplet' || m.type === 'quad');
    const manT = trips.filter(t => t.tiles[0] <= 9).map(t => t.tiles[0]);
    const pinT = trips.filter(t => t.tiles[0] >= 11 && t.tiles[0] <= 19).map(t => t.tiles[0] - 10);
    const souT = trips.filter(t => t.tiles[0] >= 21 && t.tiles[0] <= 29).map(t => t.tiles[0] - 20);
    for (const r of manT) {
      if (pinT.includes(r) && souT.includes(r)) {
        yaku.push({ name: 'Sanshoku Doukou', han: 2, openHan: 2 });
        break;
      }
    }
  }

  // Toitoi (all triplets)
  if (d.mentsu.every(m => m.type === 'triplet' || m.type === 'quad')) {
    yaku.push({ name: 'Toitoi', han: 2, openHan: 2 });
  }

  // Sanankou (three concealed triplets)
  {
    let concealedTrips = closedMentsu(d).filter(
      m => m.type === 'triplet' || m.type === 'quad'
    ).length;
    // If winning by ron, the winning tile's triplet is not considered concealed
    if (!ctx.tsumo && d.waitType === 'shanpon') concealedTrips--;
    if (concealedTrips >= 3) {
      yaku.push({ name: 'Sanankou', han: 2, openHan: 2 });
    }
  }

  // Suuankou (four concealed triplets — yakuman)
  if (!open) {
    const allTrips = d.mentsu.every(m => m.type === 'triplet' || m.type === 'quad');
    if (allTrips) {
      let concealedTrips = d.mentsu.filter(m => !m.open).length;
      if (!ctx.tsumo && d.waitType === 'shanpon') concealedTrips--;
      if (concealedTrips === 4) {
        yaku.push({ name: 'Suuankou', han: 13 });
        if (ctx.tsumo && d.waitType === 'tanki') {
          // Suuankou Tanki — double yakuman in some rules
          yaku.push({ name: 'Suuankou Tanki', han: 26 });
        }
      }
    }
  }

  // Honitsu (half flush — one suit + honors)
  {
    const suited = tiles.filter(isSuited);
    if (suited.length > 0) {
      const suitBase = Math.floor(suited[0] / 10) * 10;
      if (suited.every(t => Math.floor(t / 10) * 10 === suitBase)) {
        yaku.push({ name: 'Honitsu', han: 3, openHan: 2 });
      }
    }
  }

  // Chinitsu (full flush — one suit only, no honors)
  if (tiles.every(isSuited)) {
    const suitBase = Math.floor(tiles[0] / 10) * 10;
    if (tiles.every(t => Math.floor(t / 10) * 10 === suitBase)) {
      // Remove honitsu if present
      const honIdx = yaku.findIndex(y => y.name === 'Honitsu');
      if (honIdx !== -1) yaku.splice(honIdx, 1);
      yaku.push({ name: 'Chinitsu', han: 6, openHan: 5 });
    }
  }

  // Chinroutou (all terminals — yakuman)
  if (tiles.every(isTerminal)) {
    yaku.push({ name: 'Chinroutou', han: 13 });
  }

  // Tsuuiisou (all honors — yakuman)
  if (tiles.every(isHonor)) {
    yaku.push({ name: 'Tsuuiisou', han: 13 });
  }

  // Ryuuiisou (all green — yakuman): 2s 3s 4s 6s 8s 6z
  if (tiles.every(isGreen)) {
    yaku.push({ name: 'Ryuuiisou', han: 13 });
  }

  // Daisangen (three dragon triplets — yakuman)
  if (dragonTriplets(d).length === 3) {
    yaku.push({ name: 'Daisangen', han: 13 });
  }

  // Shousuushi (three wind triplets + wind pair — yakuman)
  {
    const wTrips = windTriplets(d).length;
    const pairIsWind = isWind(d.pair);
    if (wTrips === 3 && pairIsWind) {
      yaku.push({ name: 'Shousuushi', han: 13 });
    }
  }

  // Daisuushi (four wind triplets — double yakuman)
  if (windTriplets(d).length === 4) {
    yaku.push({ name: 'Daisuushi', han: 26 });
  }

  // Chuuren Poutou (nine gates — closed only)
  if (!open) {
    const sorted = [...tiles].sort((a, b) => a - b);
    if (sorted.every(isSuited)) {
      const suitBase = Math.floor(sorted[0] / 10) * 10;
      if (sorted.every(t => Math.floor(t / 10) * 10 === suitBase)) {
        const ranks = sorted.map(t => t - suitBase);
        const base = [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9];
        const extra = winTile - suitBase;
        if (extra >= 1 && extra <= 9) {
          const test = [...base, extra].sort((a, b) => a - b);
          if (test.join(',') === ranks.join(',')) {
            yaku.push({ name: 'Chuuren Poutou', han: 13 });
          }
        }
      }
    }
  }

  // Suukantsu (four quads — yakuman)
  if (d.mentsu.filter(m => m.type === 'quad').length === 4) {
    yaku.push({ name: 'Suukantsu', han: 13 });
  }

  // Haitei / Houtei
  if (ctx.haitei) yaku.push({ name: 'Haitei', han: 1, openHan: 1 });
  if (ctx.houtei) yaku.push({ name: 'Houtei', han: 1, openHan: 1 });

  // Rinshan
  if (ctx.rinshan) yaku.push({ name: 'Rinshan', han: 1, openHan: 1 });

  // Chankan
  if (ctx.chankan) yaku.push({ name: 'Chankan', han: 1, openHan: 1 });

  // Tenhou / Chihou
  if (ctx.tenhou) yaku.push({ name: 'Tenhou', han: 13 });
  if (ctx.chihou) yaku.push({ name: 'Chihou', han: 13 });

  // Filter open-hand restrictions and apply open han values
  return yaku
    .filter(y => open ? y.openHan !== undefined : true)
    .map(y => open && y.openHan !== undefined ? { ...y, han: y.openHan } : y);
}

// ---------------------------------------------------------------------------
// Yaku for special hands
// ---------------------------------------------------------------------------

function detectChitoiYaku(
  _d: ChitoiDecomposition,
  ctx: GameContext
): YakuResult[] {
  const yaku: YakuResult[] = [{ name: 'Chiitoi', han: 2 }];
  if (ctx.riichi) yaku.push({ name: 'Riichi', han: 1 });
  if (ctx.doubleRiichi) yaku.push({ name: 'Double Riichi', han: 2 });
  if (ctx.ippatsu) yaku.push({ name: 'Ippatsu', han: 1 });
  if (ctx.tsumo) yaku.push({ name: 'Menzen Tsumo', han: 1 });
  if (ctx.haitei) yaku.push({ name: 'Haitei', han: 1 });
  if (ctx.houtei) yaku.push({ name: 'Houtei', han: 1 });
  return yaku;
}

function detectKokushiYaku(
  d: KokushiDecomposition,
  ctx: GameContext
): YakuResult[] {
  const yaku: YakuResult[] = [
    { name: d.waitType === 'kokushi13' ? 'Kokushi Musou 13-way' : 'Kokushi Musou', han: 13 },
  ];
  if (ctx.tenhou) yaku.push({ name: 'Tenhou', han: 13 });
  if (ctx.chihou) yaku.push({ name: 'Chihou', han: 13 });
  return yaku;
}

// ---------------------------------------------------------------------------
// Public entry
// ---------------------------------------------------------------------------

export function detectYaku(
  d: Decomposition,
  ctx: GameContext,
  winTile: number
): YakuResult[] {
  if (d.type === 'standard') return detectStandardYaku(d, ctx, winTile);
  if (d.type === 'chiitoi') return detectChitoiYaku(d, ctx);
  return detectKokushiYaku(d, ctx);
}
