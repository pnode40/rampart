// The starting walls a side can choose. To keep it fair, every shape uses 28 wall squares and walls in
// 36 squares of land, and the home castle never moves. A test checks this.
export type ShapeName = 'square' | 'cross' | 'wide' | 'tall';

export interface Shape { name: ShapeName; title: string; note: string; rows: readonly string[] }

const shape = (name: ShapeName, title: string, note: string, picture: string): Shape => ({ name, title, note, rows: picture.trim().split('\n') });

// # wall, H home castle, . land. Drawn for the left side, with the river on the right; the right side is the same turned halfway round.
export const SHAPES: readonly Shape[] = [
  shape('square', 'Square', 'Most room for cannons', `
########
#......#
#......#
#..HH..#
#..HH..#
#......#
#......#
########`),
  shape('cross', 'Cross', 'Most towers, tightest inside', `
..######..
..#....#..
##......##
#...HH...#
#...HH...#
##......##
..#....#..
..######..`),
  shape('wide', 'Wide', 'Smallest front, reaches far back', `
.##########
#.....HH..#
#.....HH..#
#.........#
#.........#
.##########`),
  shape('tall', 'Tall', 'Longest front, thin from front to back', `
#####.
#....#
#....#
#....#
#....#
#HH..#
#HH..#
#....#
#....#
#....#
#####.`),
];

export const shapeOf = (name: ShapeName): Shape => SHAPES.find(s => s.name === name)!;

/** The wall squares, counted from the top left square of the home castle. */
export function wallsOf(name: ShapeName): [number, number][] {
  const { rows } = shapeOf(name), hy = rows.findIndex(r => r.includes('H')), hx = rows[hy].indexOf('H');
  return rows.flatMap((row, y) => [...row].flatMap((mark, x) => (mark === '#' ? [[x - hx, y - hy] as [number, number]] : [])));
}

/** How far right of the castle's left edge the wall facing the river stands, level with the castle's top row. */
export const frontOf = (name: ShapeName): number => Math.max(...wallsOf(name).filter(([, y]) => y === 0).map(([x]) => x));

const NEAR = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
/**
 * Where walls turn a corner, which is where the towers stand. A corner is one wall square with exactly
 * two neighbours, one beside it and one above or below. Where two runs only touch at their tips, the
 * tip of the level run gets the tower, unless there is one right next to it.
 */
export function cornersOf(squares: readonly (readonly [number, number])[], tipsTouch: boolean): [number, number][] {
  const key = (x: number, y: number): string => `${x},${y}`, walls = new Set(squares.map(([x, y]) => key(x, y))), found = new Set<string>();
  const near = (x: number, y: number): boolean[] => NEAR.map(([dx, dy]) => walls.has(key(x + dx, y + dy)));
  for (const [x, y] of squares) {
    const [n, e, s, w] = near(x, y);
    if (n !== s && e !== w) found.add(key(x, y));
  }
  if (tipsTouch) for (const [x, y] of squares) for (const way of [1, -1]) {
    const tip = (a: number, b: number): boolean => near(a, b).filter(Boolean).length === 1;
    const joined = walls.has(key(x + way, y + 1)) && !walls.has(key(x + way, y)) && !walls.has(key(x, y + 1));
    if (!joined || !tip(x, y) || !tip(x + way, y + 1)) continue;
    const crowded = [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => found.has(key(x + dx, y + dy)) || found.has(key(x + way + dx, y + 1 + dy))));
    const [, e, , w] = near(x, y);
    if (!crowded) found.add(e || w ? key(x, y) : key(x + way, y + 1));
  }
  return squares.filter(([x, y]) => found.has(key(x, y))).map(([x, y]) => [x, y]);
}
