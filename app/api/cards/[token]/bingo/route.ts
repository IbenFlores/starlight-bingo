import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { evaluateBingoStage, getStageLabel } from "@/lib/bingo";

export async function POST(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const client = await pool.connect();
  try {
    const { token } = await context.params;

    await client.query("BEGIN");
    const cardRes = await client.query(
      "SELECT token, player_name, grid, marks FROM cards WHERE token = $1 FOR UPDATE",
      [token]
    );

    if (cardRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Card not found", kicked: true }, { status: 410 });
    }

    const gameRes = await client.query(
      "SELECT drawn_numbers, current_number, current_stage FROM games WHERE id = 1 FOR UPDATE"
    );
    const drawnNumbers: number[] = gameRes.rows[0]?.drawn_numbers || [];
    const currentNumber: number | null = gameRes.rows[0]?.current_number ?? null;
    const currentStage: number = gameRes.rows[0]?.current_stage || 1;

    const alreadyWonRes = await client.query(
      "SELECT stage FROM bingo_winners WHERE token = $1 ORDER BY stage ASC",
      [token]
    );
    const wonStages: number[] = alreadyWonRes.rows.map((r) => Number(r.stage));

    if (wonStages.length >= 3) {
      await client.query("ROLLBACK");
      return NextResponse.json({
        isBingo: false,
        currentStage,
        wonStages,
        message: "Ya ganaste las 3 etapas posibles de esta partida.",
      });
    }

    if (wonStages.includes(currentStage)) {
      await client.query("ROLLBACK");
      return NextResponse.json({
        isBingo: false,
        currentStage,
        wonStages,
        message: `Ya ganaste la etapa de ${getStageLabel(currentStage)}.`,
      });
    }

    const card = cardRes.rows[0];
    const result = evaluateBingoStage(card.grid, card.marks, drawnNumbers, currentStage);

    if (!result.isValid) {
      await client.query("ROLLBACK");
      return NextResponse.json({
        isBingo: false,
        currentStage,
        wonStages,
        message: result.message || "Aún no completas la etapa actual.",
      });
    }

    await client.query(
      `INSERT INTO bingo_winners (token, player_name, stage, pattern, winning_ball)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (token, stage) DO NOTHING`,
      [token, card.player_name, currentStage, result.pattern, currentNumber]
    );

    const nextStage = currentStage < 3 ? currentStage + 1 : 3;
    if (currentStage < 3) {
      await client.query(
        "UPDATE games SET current_stage = $1, updated_at = NOW() WHERE id = 1",
        [nextStage]
      );
    }

    await client.query(
      `UPDATE cards
       SET bingo_won = TRUE,
           bingo_won_at = COALESCE(bingo_won_at, NOW()),
           winning_pattern = $2,
           winning_ball = $3
       WHERE token = $1`,
      [token, `${getStageLabel(currentStage)}: ${result.pattern}`, currentNumber]
    );

    const updatedWonStagesRes = await client.query(
      "SELECT stage FROM bingo_winners WHERE token = $1 ORDER BY stage ASC",
      [token]
    );
    const winnersRes = await client.query(
      `SELECT token, player_name, stage, pattern, winning_ball, won_at
       FROM bingo_winners
       ORDER BY stage ASC, won_at ASC, id ASC`
    );

    await client.query("COMMIT");

    return NextResponse.json({
      isBingo: true,
      validatedStage: currentStage,
      nextStage,
      pattern: result.pattern,
      matchedCells: result.matchedCells,
      winningBall: currentNumber,
      wonStages: updatedWonStagesRes.rows.map((r) => Number(r.stage)),
      winners: winnersRes.rows,
    });
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ error: "Failed to verify bingo" }, { status: 500 });
  } finally {
    client.release();
  }
}