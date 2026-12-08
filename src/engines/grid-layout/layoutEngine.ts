import { GridLayoutShape, LayoutNode } from '../../types/game';

/**
 * Generates genuinely distinct, non-overlapping geometric layouts
 * mapped onto a [0..100] x [0..100] arena percentage coordinate space.
 * Small node counts (5..12, e.g. Shadow Memory) cluster compactly around the center
 * so tiles have balanced breathing room without huge empty corner gaps.
 */

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getTileSizePercent(count: number): number {
  if (count <= 8) return 20.0;
  if (count <= 10) return 18.2;
  if (count <= 12) return 16.8;
  if (count <= 16) return 15.0;
  if (count <= 25) return 12.6;
  return 10.6; // up to 36
}

/**
 * Iterative relaxation pass to guarantee zero overlapping tiles
 * while staying strictly inside safe padded arena bounds.
 */
export function resolveOverlaps(
  nodes: LayoutNode[],
  tileSize: number,
  boundsPad: number
): LayoutNode[] {
  const minDist = tileSize * 1.15;
  const result = nodes.map((n) => ({ ...n }));

  for (let iter = 0; iter < 45; iter++) {
    let moved = false;
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const dx = result[j].xPercent - result[i].xPercent;
        const dy = result[j].yPercent - result[i].yPercent;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          moved = true;
          const overlap = (minDist - dist) * 0.55;
          const nx = dist > 0.001 ? dx / dist : Math.cos((i + j) * 1.7);
          const ny = dist > 0.001 ? dy / dist : Math.sin((i + j) * 1.7);
          result[i].xPercent -= nx * overlap;
          result[i].yPercent -= ny * overlap;
          result[j].xPercent += nx * overlap;
          result[j].yPercent += ny * overlap;
        }
      }
      result[i].xPercent = clamp(result[i].xPercent, boundsPad, 100 - boundsPad);
      result[i].yPercent = clamp(result[i].yPercent, boundsPad, 100 - boundsPad);
    }
    if (!moved) break;
  }

  return result;
}

/**
 * Dynamically re-clamps and resolves overlaps when viewport aspect/padding tightens on resize.
 */
export function clampNodesToBounds(
  nodes: LayoutNode[],
  extraBoundsPad = 0
): LayoutNode[] {
  if (nodes.length === 0) return [];
  const tileSize = nodes[0].sizePercent;
  const basePad =
    nodes.length <= 12
      ? Math.max(13.5, tileSize * 0.58 + 1.8)
      : tileSize * 0.56 + 1.5;
  return resolveOverlaps(nodes, tileSize, Math.min(24, basePad + Math.max(0, extraBoundsPad)));
}

/**
 * Normalizes raw coordinates into balanced bounds centered inside the arena.
 * Smaller tile counts (5..12) get tighter center framing so there are no awkward empty gaps.
 */
function normalizePoints(
  points: Array<{ x: number; y: number }>,
  tileSize: number,
  count: number
): LayoutNode[] {
  if (points.length === 0) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);

  const extraCenterPad =
    count <= 6 ? 12 : count <= 8 ? 9 : count <= 10 ? 6.5 : count <= 12 ? 4.5 : 0;
  const pad = tileSize * 0.6 + 2 + extraCenterPad;
  const usable = 100 - pad * 2;

  const rawNodes: LayoutNode[] = points.map((p, idx) => ({
    index: idx,
    xPercent: pad + ((p.x - minX) / spanX) * usable,
    yPercent: pad + ((p.y - minY) / spanY) * usable,
    sizePercent: tileSize,
    pathOrder: idx,
  }));

  const safeBoundsPad =
    count <= 12
      ? Math.max(13.5, tileSize * 0.58 + 1.8)
      : tileSize * 0.56 + 1.5;
  return resolveOverlaps(rawNodes, tileSize, safeBoundsPad);
}

export function generateLayoutNodes(
  shape: GridLayoutShape,
  count: number
): LayoutNode[] {
  const tileSize = getTileSizePercent(count);
  const cols =
    count <= 6 ? 3 : count <= 9 ? 3 : count <= 12 ? 4 : Math.ceil(Math.sqrt(count));
  const points: Array<{ x: number; y: number }> = [];

  switch (shape) {
    case 'square': {
      const totalRows = Math.ceil(count / cols);
      for (let i = 0; i < count; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        // Center incomplete bottom row symmetrically
        const itemsInThisRow =
          r === totalRows - 1 ? count - r * cols : cols;
        const rowShift = (cols - itemsInThisRow) * 0.5;
        points.push({ x: c + rowShift, y: r });
      }
      break;
    }

    case 'honeycomb': {
      const totalRows = Math.ceil(count / cols);
      for (let i = 0; i < count; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const itemsInThisRow =
          r === totalRows - 1 ? count - r * cols : cols;
        const rowShift = (cols - itemsInThisRow) * 0.5;
        const offset = r % 2 === 1 ? 0.45 : 0;
        points.push({ x: c + rowShift + offset, y: r * 0.9 });
      }
      break;
    }

    case 'diamond': {
      const raw: Array<{ x: number; y: number; dist: number }> = [];
      const radius = Math.ceil(Math.sqrt(count)) + 1;
      for (let u = -radius; u <= radius; u++) {
        for (let v = -radius; v <= radius; v++) {
          const x = (u - v) * 0.72;
          const y = (u + v) * 0.72;
          const manhattan = Math.abs(u) + Math.abs(v);
          raw.push({ x, y, dist: manhattan + Math.hypot(x, y) * 0.05 });
        }
      }
      raw.sort((a, b) => a.dist - b.dist || a.y - b.y || a.x - b.x);
      for (let i = 0; i < count; i++) {
        points.push({ x: raw[i].x, y: raw[i].y });
      }
      break;
    }

    case 'circular': {
      points.push({ x: 0, y: 0 });
      let placed = 1;
      let ring = 1;
      while (placed < count) {
        const capacity = Math.min(count - placed, ring * 6);
        const radius = ring * 1.18;
        for (let k = 0; k < capacity; k++) {
          const angle = (k / capacity) * Math.PI * 2 - Math.PI / 2;
          points.push({
            x: Math.cos(angle) * radius,
            y: Math.sin(angle) * radius,
          });
          placed++;
        }
        ring++;
      }
      break;
    }

    case 'spiral': {
      for (let i = 0; i < count; i++) {
        const t = i + 0.5;
        const angle = t * 2.3999632;
        const r = Math.sqrt(t);
        points.push({
          x: Math.cos(angle) * r,
          y: Math.sin(angle) * r,
        });
      }
      break;
    }

    case 'star': {
      const arms = 5;
      if (count >= 1) points.push({ x: 0, y: 0 });
      let placed = 1;
      let layer = 1;
      while (placed < count) {
        const useSubPoints = layer >= 2 && placed + arms * 2 <= count;
        const nodesInLayer = Math.min(count - placed, useSubPoints ? arms * 2 : arms);
        for (let k = 0; k < nodesInLayer; k++) {
          const angle = (k / nodesInLayer) * Math.PI * 2 - Math.PI / 2;
          const isOuter = !useSubPoints || k % 2 === 0;
          const r = layer * (isOuter ? 1.35 : 0.85);
          points.push({
            x: Math.cos(angle) * r,
            y: Math.sin(angle) * r,
          });
          placed++;
        }
        layer++;
      }
      break;
    }

    case 'labyrinth': {
      let dir = 1;
      let r = 0;
      let c = 0;
      for (let i = 0; i < count; i++) {
        const chamberBump = r % 2 === 1 && c === cols - 1 ? 0.35 : 0;
        points.push({ x: c * 1.05 + chamberBump, y: r * 1.08 });
        c += dir;
        if (c >= cols || c < 0) {
          dir *= -1;
          c = clamp(c, 0, cols - 1);
          r++;
        }
      }
      break;
    }

    case 'zigzag': {
      for (let i = 0; i < count; i++) {
        const r = Math.floor(i / cols);
        const colInRow = i % cols;
        const c = r % 2 === 0 ? colInRow : cols - 1 - colInRow;
        const waveY = r + (c % 2 === 0 ? -0.22 : 0.22);
        points.push({ x: c * 1.12, y: waveY * 1.15 });
      }
      break;
    }

    case 'cross': {
      // Tactical plus/X arms radiating from center core
      points.push({ x: 0, y: 0 });
      const armAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2, Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
      let placed = 1;
      let ring = 1;
      while (placed < count) {
        const activeArms = ring <= 3 ? 4 : 8;
        for (let k = 0; k < activeArms && placed < count; k++) {
          const ang = armAngles[k % armAngles.length];
          const r = ring * 1.05;
          points.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r });
          placed++;
        }
        ring++;
      }
      break;
    }

    case 'clusters': {
      // Quad-sector island clusters separating quadrants cleanly
      const centers = [
        { cx: -1.45, cy: -1.45 },
        { cx: 1.45, cy: -1.45 },
        { cx: -1.45, cy: 1.45 },
        { cx: 1.45, cy: 1.45 },
      ];
      for (let i = 0; i < count; i++) {
        const quad = centers[i % 4];
        const localIdx = Math.floor(i / 4);
        const ang = localIdx * 2.1;
        const dist = localIdx === 0 ? 0 : 0.55 + Math.sqrt(localIdx) * 0.42;
        points.push({
          x: quad.cx + Math.cos(ang) * dist,
          y: quad.cy + Math.sin(ang) * dist,
        });
      }
      break;
    }

    case 'vortex': {
      // Twin logarithmic galaxy arms spiraling outward
      for (let i = 0; i < count; i++) {
        const armOffset = (i % 2) * Math.PI;
        const step = Math.floor(i / 2) + 0.6;
        const angle = armOffset + step * 0.68;
        const r = 0.4 + Math.sqrt(step) * 0.95;
        points.push({
          x: Math.cos(angle) * r,
          y: Math.sin(angle) * r,
        });
      }
      break;
    }

    case 'hourglass': {
      // Symmetric top & bottom tapered funnels with strictly unique node slots
      const half = Math.ceil(count / 2);
      const placeHalf = (n: number, yDir: -1 | 1) => {
        let rem = n;
        let row = 0;
        while (rem > 0) {
          const cap = Math.min(rem, row + 2);
          const y = yDir * (0.48 + row * 0.78);
          for (let c = 0; c < cap; c++) {
            const x = (c - (cap - 1) / 2) * 1.02;
            points.push({ x, y });
          }
          rem -= cap;
          row++;
        }
      };
      placeHalf(half, -1);
      placeHalf(count - half, 1);
      break;
    }

    default: {
      for (let i = 0; i < count; i++) {
        points.push({ x: i % cols, y: Math.floor(i / cols) });
      }
    }
  }

  return normalizePoints(points, tileSize, count);
}

export function getMinimumPairDistancePercent(nodes: LayoutNode[]): number {
  let min = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = Math.hypot(
        nodes[i].xPercent - nodes[j].xPercent,
        nodes[i].yPercent - nodes[j].yPercent
      );
      if (d < min) min = d;
    }
  }
  return min;
}
