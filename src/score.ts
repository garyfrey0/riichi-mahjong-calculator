export interface PointsResult {
  han: number;
  fu: number;
  /** Total points the winner receives */
  total: number;
  /** Breakdown of who pays what */
  payments: {
    /** Points paid by the dealer (or total for ron) */
    dealer: number;
    /** Points paid by each non-dealer (tsumo only) */
    nonDealer?: number;
  };
  limit?: string;
}

const MANGAN_BASE = 8000;

const LIMIT_NAMES: Record<string, string> = {
  mangan: 'Mangan',
  haneman: 'Haneman',
  baiman: 'Baiman',
  sanbaiman: 'Sanbaiman',
  yakuman: 'Yakuman',
  double_yakuman: 'Double Yakuman',
};

function limitPoints(
  han: number,
  isDealer: boolean,
  tsumo: boolean
): PointsResult | null {
  let base: number;
  let limitName: string;

  if (han >= 26) { base = MANGAN_BASE * 4 * 2; limitName = 'double_yakuman'; }
  else if (han >= 13) { base = MANGAN_BASE * 4; limitName = 'yakuman'; }
  else if (han >= 11) { base = MANGAN_BASE * 3; limitName = 'sanbaiman'; }
  else if (han >= 8) { base = MANGAN_BASE * 2; limitName = 'baiman'; }
  else if (han >= 6) { base = MANGAN_BASE * 1.5; limitName = 'haneman'; }
  else if (han >= 5) { base = MANGAN_BASE; limitName = 'mangan'; }
  else return null;

  return buildPayment(base, isDealer, tsumo, limitName);
}

function buildPayment(
  base: number,
  isDealer: boolean,
  tsumo: boolean,
  limit?: string
): PointsResult {
  const round10 = (n: number) => Math.ceil(n / 100) * 100;

  if (tsumo) {
    if (isDealer) {
      // All three non-dealers pay base/3 each (dealer = base)
      const each = round10(base / 3);
      return {
        han: 0, fu: 0,
        total: each * 3,
        payments: { dealer: each, nonDealer: each },
        limit,
      };
    } else {
      // Dealer pays base/2, each non-dealer pays base/4
      const dealerPays = round10(base / 2);
      const nonDealerPays = round10(base / 4);
      return {
        han: 0, fu: 0,
        total: dealerPays + nonDealerPays * 2,
        payments: { dealer: dealerPays, nonDealer: nonDealerPays },
        limit,
      };
    }
  } else {
    // Ron: discarder pays full amount
    return {
      han: 0, fu: 0,
      total: base,
      payments: { dealer: base },
      limit,
    };
  }
}

/** Round basic points up to nearest 100 */
function roundUp100(n: number): number {
  return Math.ceil(n / 100) * 100;
}

export function calculatePoints(
  han: number,
  fu: number,
  isDealer: boolean,
  tsumo: boolean,
  honba = 0,
  riichiBetsOnTable = 0
): PointsResult {
  const honbaBonus = honba * 300;

  // Check for limit hands first
  const limit = limitPoints(han, isDealer, tsumo);
  if (limit) {
    // Check if it meets mangan from basic points calculation too
    const basicPoints = fu * Math.pow(2, han + 2);
    if (han < 5 && basicPoints < 2000) {
      // Not actually mangan — shouldn't happen, but guard
    }
    limit.total += honbaBonus + riichiBetsOnTable * 1000;
    return { ...limit, han, fu };
  }

  const basicPoints = fu * Math.pow(2, han + 2);

  // Check if basic points reach mangan threshold
  if (basicPoints >= 2000) {
    const manganResult = limitPoints(5, isDealer, tsumo)!;
    manganResult.total += honbaBonus + riichiBetsOnTable * 1000;
    return { ...manganResult, han, fu };
  }

  const round10 = (n: number) => Math.ceil(n / 10) * 10;

  let total: number;
  let dealerPays: number;
  let nonDealerPays: number | undefined;

  if (tsumo) {
    if (isDealer) {
      const each = round10(basicPoints * 2);
      total = each * 3;
      dealerPays = each;
      nonDealerPays = each;
    } else {
      const dPays = round10(basicPoints * 2);
      const ndPays = round10(basicPoints);
      total = dPays + ndPays * 2;
      dealerPays = dPays;
      nonDealerPays = ndPays;
    }
  } else {
    // Ron
    const multiplier = isDealer ? 6 : 4;
    total = round10(basicPoints * multiplier);
    dealerPays = total;
  }

  total += honbaBonus + riichiBetsOnTable * 1000;

  return {
    han,
    fu,
    total,
    payments: { dealer: dealerPays, nonDealer: nonDealerPays },
  };
}
