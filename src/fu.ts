import { isHonor, isTerminalOrHonor } from './tiles';
import { StandardDecomposition, ChitoiDecomposition, Decomposition } from './decompose';
import { GameContext } from './index';

function mentsuFu(tiles: number[], open: boolean, type: string): number {
  const tile = tiles[0];
  const isHonorOrTerminal = isTerminalOrHonor(tile);

  if (type === 'quad') {
    if (open) return isHonorOrTerminal ? 32 : 16;
    return isHonorOrTerminal ? 64 : 32; // ankan (concealed quad)
  }
  if (type === 'triplet') {
    if (open) return isHonorOrTerminal ? 4 : 2;
    return isHonorOrTerminal ? 8 : 4;
  }
  return 0; // sequences give no fu
}

export function calculateFu(
  d: Decomposition,
  ctx: GameContext,
  yakuNames: string[]
): number {
  if (d.type === 'kokushi') return 0; // handled separately

  if (d.type === 'chiitoi') return 25; // chiitoi is always 25 fu

  const s = d as StandardDecomposition;
  const isPinfu = yakuNames.includes('Pinfu');

  if (isPinfu) {
    // Pinfu tsumo = 20 fu, pinfu ron = 30 fu
    return ctx.tsumo ? 20 : 30;
  }

  let fu = 30; // base fu for ron; 20 for tsumo (added below)
  if (ctx.tsumo) fu = 20;

  // Tsumo fu (non-pinfu tsumo adds 2 fu)
  // Actually: base fu is always 30 for ron, 20 for tsumo. Menzen ron adds 10.
  // Let me redo properly:
  // Base fu = 20 for tsumo, 30 for closed ron (already includes 10 menzen bonus)
  // Open hand ron = 30 - but wait, open hands don't get the menzen bonus
  // Standard: base = 20, add 10 for menzen tsumo... actually:
  // - Base: 30
  // - Menzen ron gets no extra (30 is the base)
  // - Open hand gets no extra (30 is the base too)
  // Hmm let me use the standard formula:
  // fu = 20 (base) + wait fu + group fu + pair fu
  // Then: if menzen ron, add 10; if tsumo (non-pinfu), add 2 per player = handled at scoring

  // Reset with standard calculation
  fu = 20; // base

  // Wait fu
  if (s.waitType === 'tanki' || s.waitType === 'kanchan' || s.waitType === 'penchan') {
    fu += 2;
  }
  // shanpon and ryanmen get 0 wait fu

  // Pair fu
  const pair = s.pair;
  if (isHonor(pair)) {
    if ([35, 36, 37].includes(pair)) {
      fu += 2; // dragon pair
    } else {
      const windRank = pair - 30;
      if (windRank === ctx.seatWind) fu += 2;
      if (windRank === ctx.roundWind) fu += 2;
    }
  }

  // Mentsu fu
  for (const m of s.mentsu) {
    fu += mentsuFu(m.tiles, m.open, m.type);
  }

  // Menzen ron bonus
  const isOpen = s.mentsu.some(m => m.open);
  if (!ctx.tsumo && !isOpen) {
    fu += 10;
  }

  // Round up to nearest 10
  return Math.ceil(fu / 10) * 10;
}
