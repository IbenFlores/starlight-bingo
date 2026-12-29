import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET() {
  try {
    const gameRes = await pool.query(
      "SELECT drawn_numbers, current_number, current_stage, updated_at FROM games WHERE id = 1"
    );
    const cardsRes = await pool.query(
      "SELECT token, player_name, bingo_won, winning_pattern, winning_ball, created_at FROM cards ORDER BY created_at DESC"
    );
    const winnersRes = await pool.query(
      "SELECT token, player_name, stage, pattern, winning_ball, won_at FROM bingo_winners ORDER BY stage ASC, won_at ASC, id ASC"
    );

    const game = gameRes.rows[0] || {
      drawn_numbers: [],
      current_number: null,
      current_stage: 1,
      updated_at: new Date().toISOString(),
    };

    return NextResponse.json({
      drawnNumbers: game.drawn_numbers,
      currentNumber: game.current_number,
      currentStage: game.current_stage || 1,
      updatedAt: game.updated_at,
      cards: cardsRes.rows,
      winners: winnersRes.rows,
    });
  } catch {
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}