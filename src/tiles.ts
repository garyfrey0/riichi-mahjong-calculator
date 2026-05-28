/**
 * Tile encoding:
 *   Man  (characters): 1–9
 *   Pin  (circles):   11–19
 *   Sou  (bamboo):    21–29
 *   Honor:            31–37  (1z=East,2z=South,3z=West,4z=North,5z=Haku,6z=Hatsu,7z=Chun)
 *
 * Tile strings: "1m"–"9m", "1p"–"9p", "1s"–"9s", "1z"–"7z"
 */

export type Suit = 'm' | 'p' | 's' | 'z';
export type TileString = string;

export function encodeTile(s: TileString): number {
  const rank = parseInt(s[0], 10);
  const suit = s[1] as Suit;
  if (suit === 'm') return rank;
  if (suit === 'p') return 10 + rank;
  if (suit === 's') return 20 + rank;
  return 30 + rank;
}

export function decodeTile(n: number): TileString {
  if (n <= 9) return `${n}m`;
  if (n <= 19) return `${n - 10}p`;
  if (n <= 29) return `${n - 20}s`;
  return `${n - 30}z`;
}

export function isHonor(n: number): boolean {
  return n > 30;
}

export function isSuited(n: number): boolean {
  return n <= 29;
}

export function isTerminal(n: number): boolean {
  if (isHonor(n)) return false;
  const rank = n % 10;
  return rank === 1 || rank === 9;
}

export function isTerminalOrHonor(n: number): boolean {
  return isTerminal(n) || isHonor(n);
}

export function isGreen(n: number): boolean {
  // Tiles used in ryuuiisou: 2s 3s 4s 6s 8s 6z
  return [22, 23, 24, 26, 28, 36].includes(n);
}

export function isDragon(n: number): boolean {
  return n === 35 || n === 36 || n === 37; // Haku, Hatsu, Chun
}

export function isWind(n: number): boolean {
  return n >= 31 && n <= 34;
}

/** Returns the dora tile given an indicator tile */
export function doraFromIndicator(indicator: number): number {
  if (isHonor(indicator)) {
    const rank = indicator - 30;
    if (rank <= 4) return 30 + (rank % 4) + 1; // winds cycle 1→2→3→4→1
    return 30 + ((rank - 5) % 3) + 6;           // dragons cycle 5→6→7→5 (but stored as 5,6,7 = Haku,Hatsu,Chun)
  }
  const suit = Math.floor(indicator / 10) * 10;
  const rank = indicator % 10;
  return suit + (rank % 9) + 1;
}

export function sortTiles(tiles: number[]): number[] {
  return [...tiles].sort((a, b) => a - b);
}
