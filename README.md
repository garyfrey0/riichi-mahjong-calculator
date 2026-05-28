# riichi-score

A TypeScript library for scoring riichi mahjong hands — detects yaku, calculates han, fu, and final point payments following Japanese (WRC/Tenhou-style) rules.

## Install

```bash
npm install riichi-score
```

## Usage

```typescript
import { calculateScore } from 'riichi-score';

const result = calculateScore({
  // Closed tiles in hand, NOT including the winning tile.
  // Fully closed = 13 tiles. One open meld = 10 tiles. Etc.
  tiles: ['2m','3m','4m','5m','6m','7m','2p','3p','4p','5s','6s','8s','8s'],
  winTile: '7s',

  tsumo: false,
  riichi: true,

  seatWind: 1,   // 1=East 2=South 3=West 4=North
  roundWind: 1,

  doraIndicators: ['5m'],  // dora indicator — dora is the next tile (6m)
  uraDoraIndicators: ['3s'],

  honba: 0,
  riichiBetsOnTable: 1,
});

const { yaku, han, fu, points } = result.bestDecomposition;
console.log(yaku.map(y => `${y.name} (${y.han} han)`).join(', '));
// → "Riichi (1 han), Tanyao (1 han)"

console.log(`${han} han ${fu} fu → ${points.total} points`);
// → "2 han 30 fu → 4000 points"
```

### Open melds

```typescript
calculateScore({
  tiles: ['2p','3p','4p','6p','7p','8p','2s','3s','5s','5s'],
  winTile: '4s',
  melds: [
    { type: 'chi', tiles: ['3m','4m','5m'] },
  ],
  tsumo: false,
  seatWind: 1, roundWind: 1,
  doraIndicators: ['1z'],
});
```

## Tile notation

| Suit | Code | Example |
|------|------|---------|
| Man (characters) | `m` | `1m`–`9m` |
| Pin (circles) | `p` | `1p`–`9p` |
| Sou (bamboo) | `s` | `1s`–`9s` |
| Honors | `z` | `1z`=East `2z`=South `3z`=West `4z`=North `5z`=Haku `6z`=Hatsu `7z`=Chun |

## Input reference

| Field | Type | Description |
|-------|------|-------------|
| `tiles` | `string[]` | Closed tiles, excluding the winning tile |
| `winTile` | `string` | The winning tile |
| `melds` | `MeldInput[]` | Open melds (chi, pon, minkan, ankan) |
| `tsumo` | `boolean` | Self-draw win |
| `riichi` | `boolean` | Riichi declared |
| `doubleRiichi` | `boolean` | Double riichi |
| `ippatsu` | `boolean` | Won in ippatsu turn |
| `seatWind` | `1\|2\|3\|4` | Player's seat wind |
| `roundWind` | `1\|2\|3\|4` | Current round wind |
| `doraIndicators` | `string[]` | Dora indicator tiles |
| `uraDoraIndicators` | `string[]` | Ura dora indicators (revealed on riichi win) |
| `honba` | `number` | Honba count |
| `riichiBetsOnTable` | `number` | Riichi sticks on the table |
| `haitei` | `boolean` | Last tile from wall |
| `houtei` | `boolean` | Last tile from discard |
| `rinshan` | `boolean` | Win after kan draw |
| `chankan` | `boolean` | Robbing a kan |
| `tenhou` | `boolean` | Dealer's first draw (heavenly hand) |
| `chihou` | `boolean` | Non-dealer's first draw (earthly hand) |

## Supported yaku

**1 han closed / 1 han open:** Tanyao, Seat Wind, Round Wind, Haku, Hatsu, Chun, Haitei, Houtei, Rinshan, Chankan

**1 han closed only:** Riichi, Double Riichi, Ippatsu, Menzen Tsumo, Pinfu, Iipeiko

**2 han:** Chanta (1 open), Sanshoku Doukou, Toitoi, Sanankou, Sanshoku Doujun (1 open), Ittsu (1 open)

**3 han:** Ryanpeiko (closed), Junchan (2 open), Honitsu (2 open)

**6 han:** Chinitsu (5 open)

**Yakuman:** Kokushi Musou, Suuankou, Daisangen, Shousuushi, Tsuuiisou, Ryuuiisou, Chinroutou, Chuuren Poutou, Suukantsu, Tenhou, Chihou

**Double yakuman:** Suuankou Tanki, Daisuushi, Kokushi 13-way

## Output

```typescript
interface ScoreResult {
  bestDecomposition: {
    yaku: YakuResult[];   // [ { name: string, han: number }, ... ]
    han: number;
    fu: number;
    doraCount: number;
    uraDoraCount: number;
    points: {
      total: number;
      payments: {
        dealer: number;      // dealer pays (ron) or dealer's share (tsumo)
        nonDealer?: number;  // each non-dealer's share (tsumo only)
      };
      limit?: string;        // "Mangan", "Haneman", "Yakuman", etc.
    };
  };
  allDecompositions: ...; // every valid interpretation, for transparency
}
```

## License

MIT
