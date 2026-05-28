import { encodeTile, sortTiles, doraFromIndicator } from './tiles';
import { decompose, Decomposition, Mentsu } from './decompose';
import { detectYaku, YakuResult } from './yaku';
import { calculateFu } from './fu';
import { calculatePoints, PointsResult } from './score';

export type Wind = 1 | 2 | 3 | 4; // 1=East 2=South 3=West 4=North

export interface MeldInput {
  type: 'chi' | 'pon' | 'minkan' | 'ankan';
  /** The three (or four) tiles in the meld, e.g. ["1m","2m","3m"] */
  tiles: string[];
}

/**
 * Describe a winning riichi mahjong hand.
 *
 * `tiles` — the closed tiles in hand, NOT including the winning tile.
 *   - Fully closed hand: 13 tiles
 *   - One open meld: 10 tiles
 *   - Two open melds: 7 tiles
 *   - etc.
 *
 * Tile notation: "1m"–"9m" (man), "1p"–"9p" (pin), "1s"–"9s" (sou),
 *               "1z"–"7z" (honors: East/South/West/North/Haku/Hatsu/Chun)
 */
export interface HandInput {
  tiles: string[];
  winTile: string;
  melds?: MeldInput[];

  tsumo: boolean;
  riichi?: boolean;
  doubleRiichi?: boolean;
  ippatsu?: boolean;

  seatWind: Wind;
  roundWind: Wind;

  doraIndicators: string[];
  uraDoraIndicators?: string[];

  honba?: number;
  riichiBetsOnTable?: number;

  haitei?: boolean;  // last tile from wall (tsumo)
  houtei?: boolean;  // last tile from discard (ron)
  rinshan?: boolean; // win after drawing from kan
  chankan?: boolean; // robbing a kan
  tenhou?: boolean;  // dealer's first draw (heavenly hand)
  chihou?: boolean;  // non-dealer's first draw (earthly hand)
}

/** The full context passed to yaku/fu detectors */
export interface GameContext {
  tsumo: boolean;
  riichi: boolean;
  doubleRiichi: boolean;
  ippatsu: boolean;
  seatWind: Wind;
  roundWind: Wind;
  haitei: boolean;
  houtei: boolean;
  rinshan: boolean;
  chankan: boolean;
  tenhou: boolean;
  chihou: boolean;
  isDealer: boolean;
}

export interface ScoreResult {
  /** Each valid interpretation of the hand (there may be several) */
  bestDecomposition: {
    yaku: YakuResult[];
    han: number;
    fu: number;
    points: PointsResult;
    doraCount: number;
    uraDoraCount: number;
  };
  /** All valid decompositions and their scores, for transparency */
  allDecompositions: Array<{
    yaku: YakuResult[];
    han: number;
    fu: number;
    points: PointsResult;
  }>;
}

export class InvalidHandError extends Error {}

export function calculateScore(input: HandInput): ScoreResult {
  // Encode tiles
  const closedEncoded = input.tiles.map(encodeTile);
  const winEncoded = encodeTile(input.winTile);
  const allClosed = sortTiles([...closedEncoded, winEncoded]);

  // Encode open melds
  const openMentsu: Mentsu[] = (input.melds ?? []).map(m => ({
    type: m.type === 'chi' ? 'sequence'
        : m.type === 'pon' ? 'triplet'
        : 'quad',
    tiles: m.tiles.map(encodeTile),
    open: m.type !== 'ankan', // ankan is a concealed quad
  }));

  // Encode dora
  const doraTiles = input.doraIndicators.map(s => doraFromIndicator(encodeTile(s)));
  const uraDoraTiles = (input.uraDoraIndicators ?? []).map(s => doraFromIndicator(encodeTile(s)));

  const ctx: GameContext = {
    tsumo: input.tsumo,
    riichi: input.riichi ?? false,
    doubleRiichi: input.doubleRiichi ?? false,
    ippatsu: input.ippatsu ?? false,
    seatWind: input.seatWind,
    roundWind: input.roundWind,
    haitei: input.haitei ?? false,
    houtei: input.houtei ?? false,
    rinshan: input.rinshan ?? false,
    chankan: input.chankan ?? false,
    tenhou: input.tenhou ?? false,
    chihou: input.chihou ?? false,
    isDealer: input.seatWind === 1,
  };

  const decompositions = decompose(allClosed, openMentsu, winEncoded);

  if (decompositions.length === 0) {
    throw new InvalidHandError('No valid decomposition found for this hand');
  }

  function countDora(d: Decomposition, dorList: number[]): number {
    let tiles: number[];
    if (d.type === 'standard') {
      tiles = [...d.mentsu.flatMap(m => m.tiles), d.pair, d.pair];
    } else if (d.type === 'chiitoi') {
      tiles = d.pairs.flatMap(p => [p, p]);
    } else {
      tiles = []; // kokushi — no dora counted in some rules; we'll add 0
    }
    return tiles.reduce((sum, t) => sum + dorList.filter(d => d === t).length, 0);
  }

  const scored = decompositions.map(d => {
    const yaku = detectYaku(d, ctx, winEncoded);
    const doraCount = countDora(d, doraTiles);
    const uraDoraCount =
      (ctx.riichi || ctx.doubleRiichi) ? countDora(d, uraDoraTiles) : 0;

    const yakuHan = yaku.reduce((sum, y) => sum + y.han, 0);
    const totalHan = yakuHan + doraCount + uraDoraCount;
    const fu = calculateFu(d, ctx, yaku.map(y => y.name));

    const points = calculatePoints(
      totalHan,
      fu,
      ctx.isDealer,
      ctx.tsumo,
      input.honba ?? 0,
      input.riichiBetsOnTable ?? 0
    );

    return { yaku, han: totalHan, fu, points, doraCount, uraDoraCount };
  });

  // Filter to only valid hands (must have at least one yaku)
  const valid = scored.filter(s => s.yaku.length > 0);

  if (valid.length === 0) {
    throw new InvalidHandError('Hand has no yaku');
  }

  // Pick highest-scoring interpretation
  const best = valid.reduce((a, b) =>
    a.points.total >= b.points.total ? a : b
  );

  return {
    bestDecomposition: best,
    allDecompositions: valid.map(({ yaku, han, fu, points }) => ({
      yaku, han, fu, points,
    })),
  };
}

export { YakuResult, PointsResult };
export type { Decomposition, Mentsu };
