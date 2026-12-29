import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body.password !== process.env.HOST_PASSWORD) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }

    const res = await pool.query("SELECT drawn_numbers FROM games WHERE id = 1");
    const drawn: number[] = res.rows[0]?.drawn_numbers || [];

    const available: number[] = [];
    for (let i = 1; i <= 100; i++) {
      if (!drawn.includes(i)) {
        available.push(i);
      }
    }

    if (available.length === 0) {
      return NextResponse.json({ error: "All numbers drawn" }, { status: 400 });
    }

    const nextNumber = available[Math.floor(Math.random() * available.length)];
    const updatedDrawn = [...drawn, nextNumber];

    await pool.query(
      "UPDATE games SET drawn_numbers = $1, current_number = $2, updated_at = NOW() WHERE id = 1",
      [updatedDrawn, nextNumber]
    );

    return NextResponse.json({
      currentNumber: nextNumber,
      drawnNumbers: updatedDrawn,
    });
  } catch {
    return NextResponse.json({ error: "Failed to draw number" }, { status: 500 });
  }
}