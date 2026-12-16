import { getDifficultyForLevel, getModeDef, TUBE_CAPACITY } from '../config';
import type { GameModeId, GeneratedLevel } from '../types';
import { isTubeComplete, solveBoard } from './solver';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const levelCache = new Map<string, GeneratedLevel>();

function countAlreadySortedTubes(tubes: number[][]): number {
  let count = 0;
  for (const t of tubes) {
    if (isTubeComplete(t)) count++;
  }
  return count;
}

function createShuffledBoard(numColors: number, emptyTubes: number, rand: () => number): number[][] {
  const pool: number[] = [];
  for (let c = 0; c < numColors; c++) {
    for (let k = 0; k < TUBE_CAPACITY; k++) {
      pool.push(c);
    }
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const tubes: number[][] = [];
  for (let i = 0; i < numColors; i++) {
    tubes.push(pool.slice(i * TUBE_CAPACITY, (i + 1) * TUBE_CAPACITY));
  }
  for (let e = 0; e < emptyTubes; e++) {
    tubes.push([]);
  }
  return tubes;
}

function createReverseScrambledBoard(
  numColors: number,
  emptyTubes: number,
  rand: () => number
): number[][] {
  const tubes: number[][] = [];
  for (let c = 0; c < numColors; c++) {
    tubes.push([c, c, c, c]);
  }
  for (let e = 0; e < emptyTubes; e++) {
    tubes.push([]);
  }

  const steps = numColors * 14;
  for (let s = 0; s < steps; s++) {
    const nonEmpty: number[] = [];
    const notFull: number[] = [];
    for (let i = 0; i < tubes.length; i++) {
      if (tubes[i].length > 0) nonEmpty.push(i);
      if (tubes[i].length < TUBE_CAPACITY) notFull.push(i);
    }
    const from = nonEmpty[Math.floor(rand() * nonEmpty.length)];
    const validTargets = notFull.filter((idx) => idx !== from);
    if (validTargets.length === 0) continue;
    const to = validTargets[Math.floor(rand() * validTargets.length)];
    tubes[to].push(tubes[from].pop()!);
  }

  // Ensure empty tubes stay empty by consolidating into first numColors tubes if needed
  // Actually, reverse scramble might leave items in the last empty tubes, so re-pack non-empty items into first numColors tubes
  const items: number[] = [];
  for (const t of tubes) {
    for (const item of t) items.push(item);
  }
  const packed: number[][] = [];
  for (let i = 0; i < numColors; i++) {
    packed.push(items.slice(i * TUBE_CAPACITY, (i + 1) * TUBE_CAPACITY));
  }
  for (let e = 0; e < emptyTubes; e++) {
    packed.push([]);
  }
  return packed;
}

export function generateLevel(mode: GameModeId, level: number): GeneratedLevel {
  const cacheKey = `${mode}:${level}`;
  const cached = levelCache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      tubes: cached.tubes.map((t) => t.slice()),
      solution: cached.solution.slice(),
    };
  }

  const modeIndex = getModeDef(mode).index;
  const baseSeed = modeIndex * 100000 + level;
  const { colors: numColors, emptyTubes } = getDifficultyForLevel(level);
  const pourAllSameColor = mode === 'water';

  let chosenTubes: number[][] | null = null;
  let chosenSolution: Array<[number, number]> = [];

  // Try deterministic sub-seeds
  for (let subSeed = 0; subSeed < 35; subSeed++) {
    const rand = mulberry32(baseSeed + subSeed * 7919);
    const candidate = createShuffledBoard(numColors, emptyTubes, rand);

    // Reject if too easy (more than 0 or 1 already sorted tubes)
    if (countAlreadySortedTubes(candidate) > 0) continue;

    const solved = solveBoard(candidate, pourAllSameColor, 150000);
    if (solved.solvable && solved.moves.length >= numColors * 2) {
      chosenTubes = candidate;
      chosenSolution = solved.moves;
      break;
    }
  }

  // Guaranteed fallback if random candidates failed
  if (!chosenTubes) {
    for (let subSeed = 0; subSeed < 30; subSeed++) {
      const rand = mulberry32(baseSeed + 99991 + subSeed * 3571);
      const candidate = createReverseScrambledBoard(numColors, emptyTubes, rand);
      if (countAlreadySortedTubes(candidate) > 1) continue;
      const solved = solveBoard(candidate, pourAllSameColor, 150000);
      if (solved.solvable) {
        chosenTubes = candidate;
        chosenSolution = solved.moves;
        break;
      }
    }
  }

  // Absolute deterministic safety net
  if (!chosenTubes) {
    const rand = mulberry32(baseSeed);
    chosenTubes = createShuffledBoard(numColors, emptyTubes, rand);
    const solved = solveBoard(chosenTubes, pourAllSameColor, 150000);
    chosenSolution = solved.moves;
  }

  const result: GeneratedLevel = {
    mode,
    level,
    tubes: chosenTubes,
    numColors,
    emptyTubes,
    parMoves: Math.max(numColors * 2, chosenSolution.length),
    solution: chosenSolution,
  };

  levelCache.set(cacheKey, result);
  return {
    ...result,
    tubes: result.tubes.map((t) => t.slice()),
    solution: result.solution.slice(),
  };
}

export function findHintMove(
  tubes: number[][],
  mode: GameModeId
): [number, number] | null {
  const pourAllSameColor = mode === 'water';
  const res = solveBoard(tubes, pourAllSameColor, 150000);
  if (res.solvable && res.moves.length > 0) {
    return res.moves[0];
  }
  return null;
}
