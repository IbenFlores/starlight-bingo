import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { evaluateBingoCard } from "@/lib/bingo";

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
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }

    const gameRes = await client.query(
      "SELECT drawn_numbers, current_number FROM games WHERE id = 1"
    );
    const drawnNumbers: number[] = gameRes.rows[0]?.drawn_numbers || [];
    const currentNumber: number | null = gameRes.rows[0]?.current_number ?? null;

    const card = cardRes.rows[0];
    const result = evaluateBingoCard(card.grid, card.marks, drawnNumbers);

    if (!result.isBingo) {
      await client.query("ROLLBACK");
      return NextResponse.json({
        isBingo: false,
        message: "Aún no hay línea válida con las bolillas cantadas.",
      });
    }

    await client.query(
      `UPDATE cards
       SET bingo_won = TRUE,
           bingo_won_at = COALESCE(bingo_won_at, NOW()),
           winning_pattern = $2,
           winning_ball = COALESCE(winning_ball, $3)
       WHERE token = $1`,
      [token, result.pattern, currentNumber]
    );

    await client.query(
      `INSERT INTO bingo_winners (token, player_name, pattern, winning_ball)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (token, winning_ball) DO NOTHING`,
      [token, card.player_name, result.pattern, currentNumber]
    );

    const winnersRes = await client.query(
      `SELECT token, player_name, pattern, winning_ball, won_at
       FROM bingo_winners
       ORDER BY won_at ASC, id ASC`
    );

    await client.query("COMMIT");

    return NextResponse.json({
      isBingo: true,
      pattern: result.pattern,
      matchedCells: result.matchedCells,
      winningBall: currentNumber,
      winners: winnersRes.rows,
    });
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ error: "Failed to verify bingo" }, { status: 500 });
  } finally {
    client.release();
  }
}