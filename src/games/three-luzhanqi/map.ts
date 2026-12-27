/**
 * The boards for two and for three armies: which points exist, and how pieces get from one to
 * another.
 *
 * Each side has the usual army chess ground of 6 rows by 5. Rows count from the front, columns
 * from the left as its own player sees them, and the sides sit clockwise, so the right edge of
 * one side leads to the left edge of the next. Turning the board by one side changes nothing.
 *
 * Two armies face each other on the ordinary board: railways cross on the left, in the middle
 * and on the right, and between those lie two mountains that nobody can pass. For three there
 * are three more points in the middle.
 */

export const ROWS = 6;
export const COLS = 5;
export const GROUND = ROWS * COLS;
/** Where the three crossings in the middle of the board for three begin, one before each side */
export const CENTRE = 3 * GROUND;

export const nodeAt = (side: number, row: number, col: number) => side * GROUND + row * COLS + col;

export interface Place {
  /** Whose ground it is; for a crossing, whose front it lies before */
  side: number;
  /** -1 for a crossing in the middle */
  row: number;
  col: number;
}

export function placeOf(node: number): Place {
  if (node >= CENTRE) return { side: node - CENTRE, row: -1, col: 2 };
  const spot = node % GROUND;
  return { side: Math.floor(node / GROUND), row: Math.floor(spot / COLS), col: spot % COLS };
}

/** 行營: nothing standing here can be attacked */
const CAMP_SPOTS = [6, 8, 12, 16, 18];
/** 大本營: nothing standing here can move again while its side is in the game */
const BASE_SPOTS = [26, 28];

export const isCamp = (node: number) => node < CENTRE && CAMP_SPOTS.includes(node % GROUND);
export const isBase = (node: number) => node < CENTRE && BASE_SPOTS.includes(node % GROUND);

/** Where an army is set up, front row first: everywhere on its ground except the camps */
export const SLOT_SPOTS = Array.from({ length: GROUND }, (_, spot) => spot).filter(
  spot => !CAMP_SPOTS.includes(spot)
);
export const ARMY_SIZE = SLOT_SPOTS.length;
export const slotRow = (slot: number) => Math.floor(SLOT_SPOTS[slot] / COLS);
export const isBaseSlot = (slot: number) => BASE_SPOTS.includes(SLOT_SPOTS[slot]);

export interface ArmyMap {
  sides: number;
  nodes: number;
  /** Any piece can go along a railway as far as it is clear, bends in the line included */
  railways: number[][];
  /** Pairs of points joined by a road, one step apart */
  roads: [number, number][];
  /** One step by road, from each point */
  roadSteps: number[][];
  /** One step by rail, whatever the direction: how a sapper sees the railways */
  railSteps: number[][];
  /** Every way to leave a point by rail without changing lines, nearest point first */
  railRuns: number[][][];
}

function layRailways(sides: number): number[][] {
  const across = [0, 1, 2, 3, 4];
  const lines = Array.from({ length: sides }, (_, side) => {
    const next = (side + 1) % sides;
    return [
      across.map(col => nodeAt(side, 0, col)),
      across.map(col => nodeAt(side, 4, col)),
      // Up the right edge, on to the next side and down its left edge
      [
        ...[4, 3, 2, 1, 0].map(row => nodeAt(side, row, 4)),
        ...across.map(row => nodeAt(next, row, 0)),
      ],
      // Straight on from the middle of the front, bearing towards the next side
      ...(sides === 3
        ? [[nodeAt(side, 0, 2), CENTRE + side, CENTRE + next, nodeAt(next, 0, 2)]]
        : []),
    ];
  }).flat();
  return sides === 2 ? [...lines, [nodeAt(0, 0, 2), nodeAt(1, 0, 2)]] : lines;
}

function layRoads(sides: number): [number, number][] {
  const roads: [number, number][] = [];
  for (let side = 0; side < sides; side++) {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const node = nodeAt(side, row, col);
        const isEdge = col === 0 || col === COLS - 1;
        if (col < COLS - 1 && row !== 0 && row !== 4) roads.push([node, node + 1]);
        if (row < ROWS - 1 && (!isEdge || row === 4)) roads.push([node, node + COLS]);
        // Camps are also reached on the diagonal
        if (isCamp(node)) {
          for (const step of [-COLS - 1, -COLS + 1, COLS - 1, COLS + 1]) {
            const other = node + step;
            if (!isCamp(other) || other > node) roads.push([node, other]);
          }
        }
      }
    }
  }
  return roads;
}

function draw(sides: number): ArmyMap {
  const nodes = sides === 3 ? CENTRE + sides : sides * GROUND;
  const listFor = () => Array.from({ length: nodes }, () => [] as number[]);
  const roads = layRoads(sides);
  const roadSteps = listFor();
  roads.forEach(([a, b]) => {
    roadSteps[a].push(b);
    roadSteps[b].push(a);
  });

  const railways = layRailways(sides);
  const railSteps = listFor();
  const railRuns: number[][][] = Array.from({ length: nodes }, () => []);
  railways.forEach(line =>
    line.forEach((node, i) => {
      for (const run of [line.slice(i + 1), line.slice(0, i).reverse()]) {
        if (run.length === 0) continue;
        railRuns[node].push(run);
        if (!railSteps[node].includes(run[0])) railSteps[node].push(run[0]);
      }
    })
  );
  return { sides, nodes, railways, roads, roadSteps, railSteps, railRuns };
}

const [TWO, THREE] = [draw(2), draw(3)];

/** The board for so many armies */
export const mapFor = (sides: number): ArmyMap => (sides === 2 ? TWO : THREE);

/** Both headquarters of a side */
export const basesOf = (side: number) => BASE_SPOTS.map(spot => side * GROUND + spot);
