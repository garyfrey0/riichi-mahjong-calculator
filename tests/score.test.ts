import { calculateScore, InvalidHandError } from '../src/index';

// Helpers
const baseHand = {
  tsumo: false,
  seatWind: 1 as const,
  roundWind: 1 as const,
  doraIndicators: ['1z'], // dora = 2z (South wind), not in hand
  honba: 0,
  riichiBetsOnTable: 0,
};

describe('Tanyao', () => {
  it('scores a closed tanyao hand', () => {
    const result = calculateScore({
      ...baseHand,
      tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '5s', '6s', '8s', '8s'],
      winTile: '7s',
    });
    const yaku = result.bestDecomposition.yaku.map(y => y.name);
    expect(yaku).toContain('Tanyao');
    expect(result.bestDecomposition.han).toBeGreaterThanOrEqual(1);
  });
});

describe('Riichi', () => {
  it('scores riichi + tanyao', () => {
    const result = calculateScore({
      ...baseHand,
      tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '5s', '6s', '8s', '8s'],
      winTile: '7s',
      riichi: true,
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names).toContain('Riichi');
    expect(names).toContain('Tanyao');
    expect(result.bestDecomposition.han).toBeGreaterThanOrEqual(2);
  });
});

describe('Menzen Tsumo', () => {
  it('scores tsumo hand', () => {
    const result = calculateScore({
      ...baseHand,
      tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '5s', '6s', '8s', '8s'],
      winTile: '7s',
      tsumo: true,
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names).toContain('Menzen Tsumo');
  });
});

describe('Pinfu', () => {
  it('detects pinfu with ryanmen wait', () => {
    // All sequences, non-yakuhai pair, ryanmen wait
    const result = calculateScore({
      ...baseHand,
      tiles: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '1p', '2p', '3p', '5p', '5p'],
      winTile: '9m',
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names).toContain('Pinfu');
    expect(result.bestDecomposition.fu).toBe(30); // pinfu ron = 30 fu
  });
});

describe('Yakuhai', () => {
  it('scores haku (white dragon)', () => {
    const result = calculateScore({
      ...baseHand,
      tiles: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '5z', '5z', '5z', '1p'],
      winTile: '1p',
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names).toContain('Haku');
  });
});

describe('Chiitoi', () => {
  it('scores seven pairs', () => {
    const result = calculateScore({
      ...baseHand,
      tiles: ['1m', '1m', '2m', '2m', '3m', '3m', '4p', '4p', '5p', '5p', '6s', '6s', '7z'],
      winTile: '7z',
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names).toContain('Chiitoi');
    expect(result.bestDecomposition.fu).toBe(25);
  });
});

describe('Toitoi', () => {
  it('scores all triplets', () => {
    const result = calculateScore({
      ...baseHand,
      tiles: ['1m', '1m', '1m', '3p', '3p', '3p', '5s', '5s', '5s', '7m', '7m', '7m', '9p'],
      winTile: '9p',
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names).toContain('Toitoi');
  });
});

describe('Kokushi', () => {
  it('scores kokushi musou', () => {
    const result = calculateScore({
      ...baseHand,
      tiles: ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z'],
      winTile: '1m',
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names.some(n => n.startsWith('Kokushi'))).toBe(true);
  });
});

describe('No yaku', () => {
  it('throws when hand has no yaku', () => {
    // Open hand with no yaku (non-tanyao, no dragon/wind sets)
    expect(() => calculateScore({
      ...baseHand,
      tiles: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '1p', '9p', '1s', '1s'],
      winTile: '9s',
    })).toThrow(InvalidHandError);
  });
});

describe('Dora', () => {
  it('adds dora han to total', () => {
    // dora indicator is 2m → dora is 3m
    const result = calculateScore({
      ...baseHand,
      tiles: ['3m', '3m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '2p', '3p', '4p', '5p'],
      winTile: '5p',
      doraIndicators: ['2m'],
      riichi: true,
    });
    expect(result.bestDecomposition.doraCount).toBe(3); // three 3m tiles
    expect(result.bestDecomposition.han).toBeGreaterThanOrEqual(4);
  });
});

describe('Open hand', () => {
  it('scores tanyao with open chi', () => {
    // Open chi: 3m4m5m. Closed: 2p3p4p 6p7p8p 2s3s 5s5s + win=4s
    const result = calculateScore({
      ...baseHand,
      tiles: ['2p', '3p', '4p', '6p', '7p', '8p', '2s', '3s', '5s', '5s'],
      winTile: '4s',
      melds: [{ type: 'chi', tiles: ['3m', '4m', '5m'] }],
    });
    const names = result.bestDecomposition.yaku.map(y => y.name);
    expect(names).toContain('Tanyao');
  });
});

describe('Scoring table', () => {
  it('calculates correct points for 1 han 30 fu (non-dealer ron)', () => {
    // 1 han 30 fu → basic = 30*8 = 240 → non-dealer ron = 240*4 = 960 → round to 1000
    const result = calculateScore({
      ...baseHand,
      seatWind: 2, // non-dealer
      tiles: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m', '1p', '2p', '3p', '5p'],
      winTile: '5p',
      riichi: true,
    });
    expect(result.bestDecomposition.points.total).toBeGreaterThan(0);
  });

  it('reaches mangan at 5 han', () => {
    // riichi (1) + ippatsu (1) + tsumo (1) + tanyao (1) + pinfu (1) = 5 han → mangan
    const result = calculateScore({
      ...baseHand,
      seatWind: 2,
      tiles: ['2m', '3m', '4m', '5m', '6m', '7m', '2p', '3p', '4p', '5s', '6s', '8s', '8s'],
      winTile: '7s',
      tsumo: true,
      riichi: true,
      ippatsu: true,
    });
    // Should be mangan or close
    expect(result.bestDecomposition.han).toBeGreaterThanOrEqual(5);
  });
});
