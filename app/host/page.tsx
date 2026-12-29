"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Dices, RotateCcw, Copy, Check, Trash2 } from "lucide-react";
import { getBallLabel, getStageLabel } from "@/lib/bingo";

interface CardSummary {
  token: string;
  player_name: string;
  bingo_won?: boolean;
}

interface WinnerEntry {
  token: string;
  player_name: string;
  stage: number;
  pattern: string;
  winning_ball: number | null;
  won_at: string;
}

interface GameState {
  drawnNumbers: number[];
  currentNumber: number | null;
  currentStage: number;
  cards: CardSummary[];
  winners: WinnerEntry[];
}

const BINGO_ROWS: { letter: string; start: number; end: number }[] = [
  { letter: "B", start: 1, end: 20 },
  { letter: "I", start: 21, end: 40 },
  { letter: "N", start: 41, end: 60 },
  { letter: "G", start: 61, end: 80 },
  { letter: "O", start: 81, end: 100 },
];

export default function HostPage() {
  const [password, setPassword] = useState("");
  const [state, setState] = useState<GameState>({
    drawnNumbers: [],
    currentNumber: null,
    currentStage: 1,
    cards: [],
    winners: [],
  });
  const [status, setStatus] = useState("");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [deletingToken, setDeletingToken] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    const res = await fetch("/api/game/state", { cache: "no-store" });
    if (res.ok) {
      const json: GameState = await res.json();
      setState({
        drawnNumbers: json.drawnNumbers || [],
        currentNumber: json.currentNumber ?? null,
        currentStage: json.currentStage || 1,
        cards: json.cards || [],
        winners: json.winners || [],
      });
    }
  }, []);

  useEffect(() => {
    loadState();
    const interval = setInterval(loadState, 4000);
    return () => clearInterval(interval);
  }, [loadState]);

  async function handleDraw() {
    setStatus("");
    const res = await fetch("/api/game/draw", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(data.error || "Error al sacar bolilla.");
      return;
    }
    setStatus(`Bolilla cantada: ${getBallLabel(data.currentNumber)}`);
    loadState();
  }

  async function handleReset() {
    if (!confirm("¿Reiniciar todas las bolillas cantadas, etapa y ganadores?")) return;
    setStatus("");
    const res = await fetch("/api/game/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(data.error || "Error al reiniciar.");
      return;
    }
    setStatus("Partida reiniciada.");
    loadState();
  }

  async function handleKickPlayer(card: CardSummary) {
    if (!password.trim()) {
      setStatus("Ingresa HOST_PASSWORD para expulsar jugadores.");
      return;
    }
    if (!confirm(`¿Borrar la cartilla y expulsar a ${card.player_name}?`)) return;

    setDeletingToken(card.token);
    setStatus("");
    try {
      const res = await fetch(`/api/cards/${card.token}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "No se pudo expulsar al jugador.");
        return;
      }
      setStatus(`Jugador expulsado: ${card.player_name}`);
      loadState();
    } finally {
      setDeletingToken(null);
    }
  }

  function copyLink(token: string) {
    const url = `${window.location.origin}/card/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 1500);
  }

  const drawnSet = new Set(state.drawnNumbers);

  return (
    <main className="relative min-h-screen p-4 md:p-8 flex justify-center">
      <div className="snow-layer" />
      <div className="ff-panel relative z-10 w-full max-w-6xl rounded-2xl p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#c9a24b]/40 pb-4">
          <div>
            <h1 className="ff-title text-3xl font-bold text-[#f7e6b5]">
              Panel del Anfitrión
            </h1>
            <p className="text-lg text-[#d9cfb8]">
              Etapa actual:{" "}
              <span className="text-[#f7e6b5] font-semibold">
                {getStageLabel(state.currentStage)}
              </span>
            </p>
          </div>
          <Link href="/" className="ff-title text-sm text-[#e0be6f] underline">
            Inicio
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-4 items-center">
          <div className="rounded-xl bg-[#0d1814] border border-[#c9a24b]/60 p-6 text-center">
            <p className="text-lg text-[#d9cfb8] mb-1">Bolilla Actual</p>
            <p className="ff-title text-6xl font-bold text-[#f7e6b5]">
              {state.currentNumber ? getBallLabel(state.currentNumber) : "—"}
            </p>
            <p className="text-sm text-[#b9ae98] mt-2">
              {state.drawnNumbers.length} / 100 bolillas
            </p>
          </div>

          <div className="space-y-3">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña de HOST_PASSWORD"
              className="w-full rounded-lg px-4 py-3 bg-[#0d1814] border border-[#c9a24b] text-[#f6efe2] focus:outline-none"
            />
            <div className="flex gap-3">
              <button
                onClick={handleDraw}
                className="ff-btn flex-1 rounded-lg py-3 px-4 flex items-center justify-center gap-2 font-bold cursor-pointer"
              >
                <Dices className="w-5 h-5" />
                Sacar Bolilla
              </button>
              <button
                onClick={handleReset}
                className="ff-btn-gold rounded-lg py-3 px-4 flex items-center justify-center gap-2 font-bold cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                Reiniciar
              </button>
            </div>
            {status && <p className="text-center text-[#f7e6b5] text-lg">{status}</p>}
          </div>
        </div>

        {state.winners.length > 0 && (
          <div className="rounded-xl bg-[#3a1216]/90 border-2 border-[#f7e6b5] p-4 space-y-2">
            <h2 className="ff-title text-xl font-bold text-[#f7e6b5]">
              Ganadores Validados
            </h2>
            <div className="grid sm:grid-cols-2 gap-2">
              {state.winners.map((w) => (
                <div
                  key={`${w.token}-${w.stage}`}
                  className="rounded-lg bg-[#0d1814]/85 border border-[#e0be6f]/60 px-3 py-2 flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#fff6e5]">{w.player_name}</span>
                    <span className="ff-title text-xs px-2 py-0.5 rounded bg-[#c9a24b] text-[#16100a] font-bold">
                      Etapa {w.stage}
                    </span>
                  </div>
                  <span className="text-sm text-[#e0be6f]">
                    {getStageLabel(w.stage)} · {w.pattern} ·{" "}
                    {w.winning_ball ? getBallLabel(w.winning_ball) : "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h2 className="ff-title text-xl text-[#e0be6f]">Tabla de Bolillas (B-I-N-G-O · 1-100)</h2>
          <div className="rounded-xl bg-[#0d1814]/90 border border-[#c9a24b]/50 p-3 space-y-2 overflow-x-auto">
            {BINGO_ROWS.map((row) => {
              const numbers = Array.from(
                { length: row.end - row.start + 1 },
                (_, i) => row.start + i
              );
              return (
                <div key={row.letter} className="flex items-center gap-2 min-w-max">
                  <div className="ff-title w-8 h-8 rounded-md bg-[#8f1d24] border border-[#e0be6f] text-[#fff6e5] font-bold flex items-center justify-center shrink-0">
                    {row.letter}
                  </div>
                  <div className="flex gap-1">
                    {numbers.map((num) => {
                      const isDrawn = drawnSet.has(num);
                      const isCurrent = state.currentNumber === num;
                      return (
                        <div
                          key={num}
                          className={`ff-title w-8 h-8 rounded-md border text-xs font-bold flex items-center justify-center ${
                            isCurrent
                              ? "bg-[#c9a24b] border-[#fff6e5] text-[#16100a] ring-2 ring-[#f7e6b5]"
                              : isDrawn
                              ? "bg-[#9c242b] border-[#f7e6b5] text-[#fff6e5]"
                              : "bg-[#13261f] border-[#c9a24b]/30 text-[#7e7768]"
                          }`}
                        >
                          {num}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="ff-title text-xl text-[#e0be6f]">
            Cartillas Activas ({state.cards.length})
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {state.cards.map((card) => (
              <div
                key={card.token}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#0d1814]/80 border border-[#c9a24b]/40 px-4 py-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg font-semibold text-[#f6efe2] truncate">
                    {card.player_name}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => copyLink(card.token)}
                    className="flex items-center gap-1 text-sm text-[#e0be6f] hover:text-[#fff6e5] cursor-pointer"
                  >
                    {copiedToken === card.token ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    {copiedToken === card.token ? "Copiado" : "Link"}
                  </button>
                  <button
                    onClick={() => handleKickPlayer(card)}
                    disabled={deletingToken === card.token}
                    className="flex items-center gap-1 text-sm text-red-300 hover:text-red-200 cursor-pointer disabled:opacity-50"
                    title="Borrar cartilla y expulsar"
                  >
                    <Trash2 className="w-4 h-4" />
                    Echar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}