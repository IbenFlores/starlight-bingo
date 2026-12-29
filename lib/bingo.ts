export interface BingoCheckResult {
  isValid: boolean;
  stage: number;
  linesCount: number;
  pattern: string | null;
  matchedCells: [number, number][];
  message?: string;
}

export function generateBingoGrid(): (number | string)[][] {
  const ranges: [number, number][] = [
    [1, 20],
    [21, 40],
    [41, 60],
    [61, 80],
    [81, 100],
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
  if (num <= 20) return `B-${num}`;
  if (num <= 40) return `I-${num}`;
  if (num <= 60) return `N-${num}`;
  if (num <= 80) return `G-${num}`;
  return `O-${num}`;
}

export function getStageLabel(stage: number): string {
  if (stage === 1) return "1 Línea";
  if (stage === 2) return "2 Líneas";
  return "Cartilla Completa (BINGO)";
}

export function evaluateBingoStage(
  grid: (number | string)[][],
  marks: boolean[][],
  drawnNumbers: number[],
  stage: number
): BingoCheckResult {
  const drawnSet = new Set(drawnNumbers);

  const isCellValid = (r: number, c: number): boolean => {
    if (r === 2 && c === 2) return true;
    if (!marks[r]?.[c]) return false;
    const val = grid[r]?.[c];
    return typeof val === "number" && drawnSet.has(val);
  };

  if (stage === 3) {
    const allCells: [number, number][] = [];
    let full = true;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (!isCellValid(r, c)) {
          full = false;
        } else {
          allCells.push([r, c]);
        }
      }
    }

    if (full) {
      return {
        isValid: true,
        stage,
        linesCount: 12,
        pattern: "Cartilla Completa (BINGO)",
        matchedCells: allCells,
      };
    }

    return {
      isValid: false,
      stage,
      linesCount: 0,
      pattern: null,
      matchedCells: [],
      message: "Aún no completas toda la cartilla con las bolillas cantadas.",
    };
  }

  const completedLines: { name: string; cells: [number, number][] }[] = [];

  for (let r = 0; r < 5; r++) {
    if ([0, 1, 2, 3, 4].every((c) => isCellValid(r, c))) {
      completedLines.push({
        name: `Fila ${r + 1}`,
        cells: [0, 1, 2, 3, 4].map((c) => [r, c]),
      });
    }
  }

  const colLetters = ["B", "I", "N", "G", "O"];
  for (let c = 0; c < 5; c++) {
    if ([0, 1, 2, 3, 4].every((r) => isCellValid(r, c))) {
      completedLines.push({
        name: `Columna ${colLetters[c]}`,
        cells: [0, 1, 2, 3, 4].map((r) => [r, c]),
      });
    }
  }

  if ([0, 1, 2, 3, 4].every((i) => isCellValid(i, i))) {
    completedLines.push({
      name: "Diagonal principal",
      cells: [0, 1, 2, 3, 4].map((i) => [i, i]),
    });
  }

  if ([0, 1, 2, 3, 4].every((i) => isCellValid(i, 4 - i))) {
    completedLines.push({
      name: "Diagonal inversa",
      cells: [0, 1, 2, 3, 4].map((i) => [i, 4 - i]),
    });
  }

  const requiredLines = stage === 1 ? 1 : 2;
  if (completedLines.length >= requiredLines) {
    const picked = completedLines.slice(0, requiredLines);
    const mergedCellsMap = new Map<string, [number, number]>();
    for (const line of picked) {
      for (const [r, c] of line.cells) {
        mergedCellsMap.set(`${r}-${c}`, [r, c]);
      }
    }

    return {
      isValid: true,
      stage,
      linesCount: completedLines.length,
      pattern: picked.map((l) => l.name).join(" + "),
      matchedCells: Array.from(mergedCellsMap.values()),
    };
  }

  return {
    isValid: false,
    stage,
    linesCount: completedLines.length,
    pattern: null,
    matchedCells: [],
    message:
      stage === 1
        ? "Aún no completas 1 línea válida con las bolillas cantadas."
        : `Tienes ${completedLines.length} línea(s) válida(s); necesitas 2 para esta etapa.`,
  };
}