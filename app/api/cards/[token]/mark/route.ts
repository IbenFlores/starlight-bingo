import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const client = await pool.connect();
  try {
    const { token } = await context.params;
    const body = await req.json();
    const row = Number(body.row);
    const col = Number(body.col);

    if (
      Number.isNaN(row) ||
      Number.isNaN(col) ||
      row < 0 ||
      row > 4 ||
      col < 0 ||
      col > 4
    ) {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }

    if (row === 2 && col === 2) {
      return NextResponse.json({ error: "Center cell is always marked" }, { status: 400 });
    }

    await client.query("BEGIN");
    const cardRes = await client.query(
      "SELECT marks FROM cards WHERE token = $1 FOR UPDATE",
      [token]
    );

    if (cardRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }

    const marks: boolean[][] = cardRes.rows[0].marks;
    marks[row][col] = !marks[row][col];

    await client.query("UPDATE cards SET marks = $1 WHERE token = $2", [
      JSON.stringify(marks),
      token,
    ]);
    await client.query("COMMIT");

    return NextResponse.json({ marks });
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ error: "Failed to update mark" }, { status: 500 });
  } finally {
    client.release();
  }
}