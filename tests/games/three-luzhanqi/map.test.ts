import {
  ARMY_SIZE,
  CENTRE,
  GROUND,
  isBase,
  isCamp,
  mapFor,
  nodeAt,
  placeOf,
} from '../../../src/games/three-luzhanqi/map';
import { layOut } from '../../../src/games/three-luzhanqi/geometry';

const sorted = (list: number[]) => [...list].sort((a, b) => a - b);

describe.each([2, 3])('The board for %i armies', sides => {
  const { nodes, roadSteps, railSteps, railRuns } = mapFor(sides);
  const all = Array.from({ length: nodes }, (_, node) => node);
  const viewers = Array.from({ length: sides }, (_, side) => side);
  /** The same point seen from the next side */
  const turned = (node: number) =>
    node >= CENTRE ? CENTRE + ((node - CENTRE + 1) % sides) : (node + GROUND) % (sides * GROUND);
  /** The board as in a mirror: left and right change places, and so do two of three sides */
  const mirrored = (node: number) => {
    const { side, row, col } = placeOf(node);
    const other = (sides - side) % sides;
    return row < 0 ? CENTRE + other : nodeAt(other, row, 4 - col);
  };

  it('should have 25 places, 5 camps and 2 headquarters for each side', () => {
    const ground = all.slice(0, GROUND);
    expect(ARMY_SIZE).toBe(25);
    expect(ground.filter(isCamp)).toHaveLength(5);
    expect(ground.filter(isBase)).toHaveLength(2);
    expect(nodes).toBe(sides === 2 ? 60 : 93);
  });

  it.each([
    ['turned', turned],
    ['mirrored', mirrored],
  ])('should be the same for every side: %s', (_, map) => {
    for (const node of all) {
      const other = map(node);
      expect(sorted(roadSteps[node].map(map))).toEqual(sorted(roadSteps[other]));
      expect(sorted(railSteps[node].map(map))).toEqual(sorted(railSteps[other]));
      expect(railRuns[node].map(run => run.map(map).join()).sort()).toEqual(
        railRuns[other].map(run => run.join()).sort()
      );
    }
  });

  it('should list every connection once, in both directions, and by road or by rail', () => {
    for (const node of all) {
      const steps = [...roadSteps[node], ...railSteps[node]];
      expect(new Set(steps).size).toBe(steps.length);
      expect(steps.length).toBeGreaterThan(0);
      for (const other of roadSteps[node]) expect(roadSteps[other]).toContain(node);
      for (const other of railSteps[node]) expect(railSteps[other]).toContain(node);
    }
  });

  it.each([
    [300, 330],
    [340, 612],
    [600, 1000],
    [606, 640],
  ])('should fit a board of %i by %i without pieces on top of each other', (width, height) => {
    for (const viewer of viewers) {
      const { spots, pieceWidth, pieceHeight } = layOut(sides, width, height, viewer);
      spots.forEach((a, i) => {
        const halfWidth = (pieceWidth * a.scale) / 2;
        const halfHeight = (pieceHeight * a.scale) / 2;
        expect(a.x - halfWidth).toBeGreaterThanOrEqual(0);
        expect(a.x + halfWidth).toBeLessThanOrEqual(width);
        expect(a.y - halfHeight).toBeGreaterThanOrEqual(0);
        expect(a.y + halfHeight).toBeLessThanOrEqual(height);
        for (const b of spots.slice(i + 1)) {
          const isApart =
            Math.abs(a.x - b.x) >= halfWidth + (pieceWidth * b.scale) / 2 ||
            Math.abs(a.y - b.y) >= halfHeight + (pieceHeight * b.scale) / 2;
          expect(isApart).toBe(true);
        }
      });
    }
  });

  it('should put the viewer below, with places large enough for a finger', () => {
    for (const viewer of viewers) {
      const { spots } = layOut(sides, 326, 598, viewer);
      const own = spots.filter((_, node) => node < CENTRE && placeOf(node).side === viewer);
      const others = spots.filter((_, node) => node < CENTRE && placeOf(node).side !== viewer);
      expect(Math.min(...own.map(spot => spot.y))).toBeGreaterThan(
        Math.max(...others.map(spot => spot.y))
      );
      own.forEach(spot => {
        expect(spot.width).toBeGreaterThanOrEqual(40);
        expect(spot.height).toBeGreaterThanOrEqual(40);
      });
    }
  });
});

describe('The board for two', () => {
  const { roadSteps, railSteps } = mapFor(2);

  it('should cross from front to front on the left, in the middle and on the right only', () => {
    for (let col = 0; col < 5; col++) {
      const across = nodeAt(1, 0, 4 - col); // Straight ahead, for two who face each other
      const steps = [...roadSteps[nodeAt(0, 0, col)], ...railSteps[nodeAt(0, 0, col)]];
      const beyond = steps.filter(node => node >= GROUND);
      expect(beyond).toEqual(col % 2 === 0 ? [across] : []);
      expect(railSteps[nodeAt(0, 0, col)].includes(across)).toBe(col % 2 === 0);
    }
  });

  it('should draw the rival as in a mirror turned round, so that crossings are straight', () => {
    for (const viewer of [0, 1]) {
      const { spots } = layOut(2, 326, 598, viewer);
      for (let col = 0; col < 5; col++) {
        const [own, far] = [nodeAt(viewer, 0, col), nodeAt(1 - viewer, 0, 4 - col)];
        expect(spots[own].x).toBeCloseTo(spots[far].x);
        expect(spots[own].y - spots[far].y).toBeGreaterThan(52); // Room for the mountains
      }
      expect(new Set(spots.map(({ scale }) => scale)).size).toBe(1);
    }
  });
});
