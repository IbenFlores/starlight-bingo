export interface BingoCheckResult {
  isBingo: boolean;
  pattern: string | null;
  matchedCells: [number, number][];
}

export function generateBingoGrid(): (number | string)[][] {
  const ranges: [number, number][] = [
    [1, 15],
    [16, 30],
    [31, 45],
    [46, 60],
    [61, 75],
  ];

  const columns: (number | string)[][] = ranges.map(([min, max]) => {
    const nums: number[] = [];
    for (let i = min; i <= max; i++) {
      nums.push(i);
    }
    for (let i = nums.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nums[i], nums[j]] = [nums[j], nums[i]];
    }
    return nums.slice(0, 5);
  });

  const grid: (number | string)[][] = [];
  for (let row = 0; row < 5; row++) {
    grid.push([
      columns[0][row],
      columns[1][row],
      columns[2][row],
      columns[3][row],
      columns[4][row],
    ]);
  }

  grid[2][2] = "FREE";
  return grid;
}

export function createEmptyMarks(): boolean[][] {
  return Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => r === 2 && c === 2)
  );
}

export function getBallLabel(num: number): string {
  if (num <= 15) return `B-${num}`;
  if (num <= 30) return `I-${num}`;
  if (num <= 45) return `N-${num}`;
  if (num <= 60) return `G-${num}`;
  return `O-${num}`;
}

export function evaluateBingoCard(
  grid: (number | string)[][],
  marks: boolean[][],
  drawnNumbers: number[]
): BingoCheckResult {
  const drawnSet = new Set(drawnNumbers);

  const isCellValid = (r: number, c: number): boolean => {
    if (r === 2 && c === 2) return true;
    if (!marks[r]?.[c]) return false;
    const val = grid[r]?.[c];
    return typeof val === "number" && drawnSet.has(val);
  };

  for (let r = 0; r < 5; r++) {
    if ([0, 1, 2, 3, 4].every((c) => isCellValid(r, c))) {
      return {
        isBingo: true,
        pattern: `Fila ${r + 1}`,
        matchedCells: [0, 1, 2, 3, 4].map((c) => [r, c]),
      };
    }
  }

  const colLetters = ["B", "I", "N", "G", "O"];
  for (let c = 0; c < 5; c++) {
    if ([0, 1, 2, 3, 4].every((r) => isCellValid(r, c))) {
      return {
        isBingo: true,
        pattern: `Columna ${colLetters[c]}`,
        matchedCells: [0, 1, 2, 3, 4].map((r) => [r, c]),
      };
    }
  }

  if ([0, 1, 2, 3, 4].every((i) => isCellValid(i, i))) {
    return {
      isBingo: true,
      pattern: "Diagonal principal",
      matchedCells: [0, 1, 2, 3, 4].map((i) => [i, i]),
    };
  }

  if ([0, 1, 2, 3, 4].every((i) => isCellValid(i, 4 - i))) {
    return {
      isBingo: true,
      pattern: "Diagonal inversa",
      matchedCells: [0, 1, 2, 3, 4].map((i) => [i, 4 - i]),
    };
  }

  return { isBingo: false, pattern: null, matchedCells: [] };
}