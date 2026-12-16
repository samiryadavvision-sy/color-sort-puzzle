import { TUBE_CAPACITY } from '../config';

export function isTubeComplete(tube: number[]): boolean {
  if (tube.length !== TUBE_CAPACITY) return false;
  const c = tube[0];
  for (let i = 1; i < TUBE_CAPACITY; i++) {
    if (tube[i] !== c) return false;
  }
  return true;
}

export function isTubeMono(tube: number[]): boolean {
  if (tube.length === 0) return false;
  const c = tube[0];
  for (let i = 1; i < tube.length; i++) {
    if (tube[i] !== c) return false;
  }
  return true;
}

export function getTopRunCount(tube: number[]): number {
  if (tube.length === 0) return 0;
  const top = tube[tube.length - 1];
  let count = 1;
  for (let i = tube.length - 2; i >= 0; i--) {
    if (tube[i] === top) count++;
    else break;
  }
  return count;
}

export function canMove(src: number[], dst: number[]): boolean {
  if (src.length === 0) return false;
  if (isTubeComplete(src)) return false;
  if (dst.length >= TUBE_CAPACITY) return false;
  if (dst.length === 0) return true;
  return src[src.length - 1] === dst[dst.length - 1];
}

export function isBoardSolved(tubes: number[][]): boolean {
  for (let i = 0; i < tubes.length; i++) {
    const t = tubes[i];
    if (t.length !== 0 && !isTubeComplete(t)) return false;
  }
  return true;
}

export function hasUsefulMove(tubes: number[][]): boolean {
  for (let i = 0; i < tubes.length; i++) {
    const src = tubes[i];
    if (src.length === 0 || isTubeComplete(src)) continue;
    const srcMono = isTubeMono(src);
    for (let j = 0; j < tubes.length; j++) {
      if (i === j) continue;
      const dst = tubes[j];
      if (!canMove(src, dst)) continue;
      // Moving a mono-color tube into an empty tube is never productive
      if (srcMono && dst.length === 0) continue;
      return true;
    }
  }
  return false;
}

function canonicalKey(tubes: number[][]): string {
  const parts = new Array<string>(tubes.length);
  for (let i = 0; i < tubes.length; i++) {
    const t = tubes[i];
    if (t.length === 0) {
      parts[i] = '';
    } else {
      let s = '';
      for (let k = 0; k < t.length; k++) {
        s += String.fromCharCode(65 + t[k]);
      }
      parts[i] = s;
    }
  }
  parts.sort();
  return parts.join('|');
}

export interface SolveResult {
  solvable: boolean;
  moves: Array<[number, number]>;
  nodesVisited: number;
}

interface CandidateMove {
  from: number;
  to: number;
  count: number;
  score: number;
}

export function solveBoard(
  initialTubes: number[][],
  pourAllSameColor: boolean,
  maxNodes = 150000
): SolveResult {
  const n = initialTubes.length;
  const tubes = initialTubes.map((t) => t.slice());
  const visited = new Set<string>();
  const path: Array<{ from: number; to: number; count: number }> = [];
  let nodesVisited = 0;

  function dfs(): boolean {
    if (isBoardSolved(tubes)) return true;
    if (nodesVisited >= maxNodes) return false;
    nodesVisited++;

    const key = canonicalKey(tubes);
    if (visited.has(key)) return false;
    visited.add(key);

    // Build scored candidate moves
    const candidates: CandidateMove[] = [];
    let firstEmptyIdx = -1;
    for (let j = 0; j < n; j++) {
      if (tubes[j].length === 0) {
        firstEmptyIdx = j;
        break;
      }
    }

    for (let i = 0; i < n; i++) {
      const src = tubes[i];
      if (src.length === 0 || isTubeComplete(src)) continue;
      const topColor = src[src.length - 1];
      const topRun = getTopRunCount(src);
      const srcMono = topRun === src.length;

      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const dst = tubes[j];
        if (dst.length >= TUBE_CAPACITY) continue;

        if (dst.length === 0) {
          // Only move into the first empty tube, and never move a mono tube into an empty tube
          if (j !== firstEmptyIdx || srcMono) continue;
          candidates.push({
            from: i,
            to: j,
            count: topRun,
            score: 10 + topRun,
          });
        } else if (dst[dst.length - 1] === topColor) {
          const space = TUBE_CAPACITY - dst.length;
          const count = Math.min(topRun, space);
          const dstMono = isTubeMono(dst);

          // Avoid splitting a mono tube onto a non-empty tube unless it finishes dst or empties src
          if (srcMono && count < src.length && dst.length + count < TUBE_CAPACITY) {
            continue;
          }

          let score = 30;
          if (dstMono && dst.length + count === TUBE_CAPACITY) {
            score = 120; // Completes a tube!
          } else if (dstMono) {
            score = 80 + count * 5; // Builds a clean mono stack
          } else if (count === src.length) {
            score = 65; // Empties source tube
          } else if (count === topRun) {
            score = 50 + count * 4; // Uncovers a new color
          }

          candidates.push({ from: i, to: j, count, score });
        }
      }
    }

    if (candidates.length === 0) return false;
    candidates.sort((a, b) => b.score - a.score);

    for (let c = 0; c < candidates.length; c++) {
      const m = candidates[c];
      const src = tubes[m.from];
      const dst = tubes[m.to];
      for (let k = 0; k < m.count; k++) {
        dst.push(src.pop()!);
      }
      path.push({ from: m.from, to: m.to, count: m.count });

      if (dfs()) return true;

      path.pop();
      for (let k = 0; k < m.count; k++) {
        src.push(dst.pop()!);
      }
      if (nodesVisited >= maxNodes) return false;
    }

    return false;
  }

  const solved = dfs();
  if (!solved) {
    return { solvable: false, moves: [], nodesVisited };
  }

  const moves: Array<[number, number]> = [];
  for (const step of path) {
    if (pourAllSameColor) {
      moves.push([step.from, step.to]);
    } else {
      for (let k = 0; k < step.count; k++) {
        moves.push([step.from, step.to]);
      }
    }
  }

  return { solvable: true, moves, nodesVisited };
}
