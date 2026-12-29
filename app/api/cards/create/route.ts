import { NextResponse } from "next/server";
import crypto from "crypto";
import pool from "@/lib/db";
import { createEmptyMarks, generateBingoGrid } from "@/lib/bingo";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const playerName = String(body.playerName || "").trim();

    if (!playerName) {
      return NextResponse.json({ error: "Player name is required" }, { status: 400 });
    }

    const normalizedName = playerName.toLowerCase();

    const existing = await pool.query(
      "SELECT token, player_name, grid, marks FROM cards WHERE player_name_normalized = $1",
      [normalizedName]
    );

    if ((existing.rowCount ?? 0) > 0) {
      const row = existing.rows[0];
      return NextResponse.json({
        token: row.token,
        playerName: row.player_name,
        grid: row.grid,
        marks: row.marks,
        rejoined: true,
      });
    }

    const token = crypto.randomBytes(6).toString("hex");
    const grid = generateBingoGrid();
    const marks = createEmptyMarks();

    await pool.query(
      `INSERT INTO cards (token, player_name, player_name_normalized, grid, marks)
       VALUES ($1, $2, $3, $4, $5)`,
      [token, playerName, normalizedName, JSON.stringify(grid), JSON.stringify(marks)]
    );

    return NextResponse.json({ token, playerName, grid, marks, rejoined: false });
  } catch {
    return NextResponse.json({ error: "Failed to create card" }, { status: 500 });
  }
}