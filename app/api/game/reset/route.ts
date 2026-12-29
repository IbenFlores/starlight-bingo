import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body.password !== process.env.HOST_PASSWORD) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }

    await pool.query(
      "UPDATE games SET drawn_numbers = '{}', current_number = NULL, current_stage = 1, updated_at = NOW() WHERE id = 1"
    );
    await pool.query("DELETE FROM bingo_winners");
    await pool.query(
      "UPDATE cards SET bingo_won = FALSE, bingo_won_at = NULL, winning_pattern = NULL, winning_ball = NULL"
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to reset game" }, { status: 500 });
  }
}