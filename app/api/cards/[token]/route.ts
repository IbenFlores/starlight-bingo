import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cardRes = await pool.query(
      "SELECT token, player_name, grid, marks, bingo_won, winning_pattern, winning_ball FROM cards WHERE token = $1",
      [token]
    );

    if (cardRes.rowCount === 0) {
      return NextResponse.json({ error: "Card not found", kicked: true }, { status: 410 });
    }

    const gameRes = await pool.query(
      "SELECT drawn_numbers, current_number, current_stage FROM games WHERE id = 1"
    );

    const wonStagesRes = await pool.query(
      "SELECT stage FROM bingo_winners WHERE token = $1 ORDER BY stage ASC",
      [token]
    );

    const winnersRes = await pool.query(
      "SELECT token, player_name, stage, pattern, winning_ball, won_at FROM bingo_winners ORDER BY stage ASC, won_at ASC, id ASC"
    );

    const card = cardRes.rows[0];
    const game = gameRes.rows[0] || {
      drawn_numbers: [],
      current_number: null,
      current_stage: 1,
    };

    return NextResponse.json({
      token: card.token,
      playerName: card.player_name,
      grid: card.grid,
      marks: card.marks,
      bingoWon: card.bingo_won,
      winningPattern: card.winning_pattern,
      winningBall: card.winning_ball,
      drawnNumbers: game.drawn_numbers,
      currentNumber: game.current_number,
      currentStage: game.current_stage || 1,
      wonStages: wonStagesRes.rows.map((r) => Number(r.stage)),
      winners: winnersRes.rows,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load card" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.password !== process.env.HOST_PASSWORD) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }

    const { token } = await context.params;
    const deleted = await pool.query(
      "DELETE FROM cards WHERE token = $1 RETURNING token",
      [token]
    );

    if (deleted.rowCount === 0) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, token });
  } catch {
    return NextResponse.json({ error: "Failed to delete card" }, { status: 500 });
  }
}