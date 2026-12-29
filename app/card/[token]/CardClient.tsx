"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Star, RefreshCw } from "lucide-react";
import { getBallLabel, getStageLabel } from "@/lib/bingo";

const STORAGE_KEY = "starlight_bingo_card";

interface StageWinner {
  token: string;
  player_name: string;
  stage: number;
  pattern: string;
  winning_ball: number | null;
}

interface CardPayload {
  token: string;
  playerName: string;
  grid: (number | string)[][];
  marks: boolean[][];
  drawnNumbers: number[];
  currentNumber: number | null;
  currentStage: number;
  wonStages: number[];
  winners: StageWinner[];
}

const HEADERS = ["B", "I", "N", "G", "O"];

export default function CardClient({ token }: { token: string }) {
  const router = useRouter();
  const [data, setData] = useState<CardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bingoStatus, setBingoStatus] = useState("");
  const [matchedSet, setMatchedSet] = useState<Set<string>>(new Set());
  const savingRef = useRef(false);
  const fetchSeqRef = useRef(0);

  const handleKicked = useCallback(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { token?: string };
        if (parsed.token === token) {
          localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {}
    router.replace("/?kicked=1");
  }, [router, token]);

  const fetchCard = useCallback(async () => {
    if (!token || savingRef.current) return;
    const seq = ++fetchSeqRef.current;

    try {
      const res = await fetch(`/api/cards/${token}`, { cache: "no-store" });
      if (seq !== fetchSeqRef.current || savingRef.current) return;

      if (res.status === 410 || res.status === 404) {
        handleKicked();
        return;
      }

      if (!res.ok) {
        setError("Error al cargar la cartilla.");
        setLoading(false);
        return;
      }

      const json: CardPayload = await res.json();
      if (seq !== fetchSeqRef.current || savingRef.current) return;

      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ token: json.token, playerName: json.playerName })
        );
      } catch {}

      setData({
        ...json,
        currentStage: json.currentStage || 1,
        wonStages: json.wonStages || [],
        winners: json.winners || [],
      });
      setError("");
    } catch {
      if (seq === fetchSeqRef.current) {
        setError("Error al cargar la cartilla.");
      }
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [token, handleKicked]);

  useEffect(() => {
    fetchCard();
    const interval = setInterval(fetchCard, 4000);
    return () => clearInterval(interval);
  }, [fetchCard]);

  async function toggleMark(row: number, col: number) {
    if (!data || (row === 2 && col === 2)) return;

    fetchSeqRef.current += 1;
    savingRef.current = true;

    const previousMarks = data.marks.map((r) => [...r]);
    const optimisticMarks = data.marks.map((r, ri) =>
      r.map((val, ci) => (ri === row && ci === col ? !val : val))
    );
    setData({ ...data, marks: optimisticMarks });

    try {
      const res = await fetch(`/api/cards/${token}/mark`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ row, col }),
      });

      if (res.status === 404 || res.status === 410) {
        handleKicked();
        return;
      }

      if (!res.ok) {
        setData((prev) => (prev ? { ...prev, marks: previousMarks } : prev));
        return;
      }

      const updated = await res.json();
      if (Array.isArray(updated.marks)) {
        setData((prev) => (prev ? { ...prev, marks: updated.marks } : prev));
      }
    } catch {
      setData((prev) => (prev ? { ...prev, marks: previousMarks } : prev));
    } finally {
      savingRef.current = false;
    }
  }

  async function claimBingo() {
    if (!data) return;
    setBingoStatus("");
    const res = await fetch(`/api/cards/${token}/bingo`, { method: "POST" });
    if (res.status === 404 || res.status === 410) {
      handleKicked();
      return;
    }

    const json = await res.json();
    if (json.isBingo) {
      const coords = new Set<string>(
        (json.matchedCells || []).map(([r, c]: [number, number]) => `${r}-${c}`)
      );
      setMatchedSet(coords);
      setBingoStatus(
        `¡Validado! Ganaste la etapa ${json.validatedStage} (${getStageLabel(
          json.validatedStage
        )}): ${json.pattern}.`
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              currentStage: json.nextStage || prev.currentStage,
              wonStages: json.wonStages || prev.wonStages,
              winners: json.winners || prev.winners,
            }
          : prev
      );
    } else {
      setBingoStatus(json.message || "Aún no completas la etapa actual.");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <p className="ff-title text-xl text-[#e0be6f]">Cargando cartilla...</p>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-4 gap-4">
        <p className="ff-title text-2xl text-red-300">{error || "Error"}</p>
        <Link href="/" className="ff-btn px-6 py-2 rounded-lg">
          Volver al inicio
        </Link>
      </main>
    );
  }

  const alreadyWonCurrentStage = data.wonStages.includes(data.currentStage);
  const reachedMaxWins = data.wonStages.length >= 3;

  const winnersByStage = [1, 2, 3].map((stageNum) => ({
    stageNum,
    entries: data.winners.filter((w) => w.stage === stageNum),
  }));

  return (
    <main className="relative min-h-screen flex flex-col items-center p-4 md:p-8">
      <div className="snow-layer" />
      <div className="ff-panel relative z-10 w-full max-w-xl rounded-2xl p-5 md:p-8">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h1 className="ff-title text-2xl md:text-3xl font-bold text-[#f7e6b5]">
              Starlight Bingo
            </h1>
            <p className="text-lg text-[#d9cfb8]">
              Jugador: <span className="text-[#fff6e5] font-semibold">{data.playerName}</span>
            </p>
          </div>

          <button
            onClick={fetchCard}
            className="p-2 rounded-lg border border-[#c9a24b]/60 text-[#e0be6f] hover:bg-[#c9a24b]/10 cursor-pointer"
            title="Forzar sincronización con el servidor"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#0d1814]/90 border border-[#c9a24b]/50 p-3">
            <p className="text-xs uppercase text-[#b9ae98]">Etapa Actual</p>
            <p className="ff-title text-lg font-bold text-[#f7e6b5]">
              {getStageLabel(data.currentStage)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0d1814]/90 border border-[#c9a24b]/50 p-3 flex items-center justify-between">
            <span className="text-sm text-[#d9cfb8]">Última:</span>
            <span className="ff-title text-2xl font-bold text-[#e0be6f]">
              {data.currentNumber ? getBallLabel(data.currentNumber) : "—"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2 mb-2">
          {HEADERS.map((letter) => (
            <div
              key={letter}
              className="ff-title text-center text-xl md:text-2xl font-bold py-2 rounded-lg bg-[#8f1d24] border border-[#e0be6f] text-[#fff6e5]"
            >
              {letter}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-5 gap-2">
          {data.grid.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const isFree = rIdx === 2 && cIdx === 2;
              const isMarked = data.marks[rIdx]?.[cIdx] ?? false;
              const isMatched = matchedSet.has(`${rIdx}-${cIdx}`);

              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  onClick={() => toggleMark(rIdx, cIdx)}
                  className={`aspect-square rounded-lg border text-lg md:text-2xl font-bold flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
                    isMatched
                      ? "bg-[#c9a24b] border-[#fff6e5] text-[#16100a] ring-2 ring-[#f7e6b5]"
                      : isMarked
                      ? "bg-[#9c242b] border-[#f7e6b5] text-[#fff6e5] shadow-[0_0_12px_rgba(224,190,111,0.45)] scale-[0.98]"
                      : "bg-[#13261f] border-[#c9a24b]/50 text-[#f2e8d5] hover:border-[#f7e6b5]"
                  }`}
                >
                  {isFree ? (
                    <Star className="w-6 h-6 md:w-8 md:h-8 text-[#f7e6b5] fill-[#f7e6b5]" />
                  ) : (
                    <span className="ff-title">{cell}</span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="mt-5 space-y-2">
          <button
            onClick={claimBingo}
            disabled={alreadyWonCurrentStage || reachedMaxWins}
            className="ff-btn-gold w-full rounded-lg py-3 text-lg font-bold tracking-wider uppercase cursor-pointer disabled:opacity-50"
          >
            {reachedMaxWins
              ? "Completaste las 3 victorias"
              : alreadyWonCurrentStage
              ? `Ya ganaste ${getStageLabel(data.currentStage)}`
              : `Cantar: ${getStageLabel(data.currentStage)}`}
          </button>
          {bingoStatus && (
            <p className="text-center text-lg text-[#f7e6b5] font-semibold">{bingoStatus}</p>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-[#c9a24b]/30 space-y-2">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#e0be6f]">
            <span>Ganadores por etapa</span>
            <span>Bolillas: {data.drawnNumbers.length}/100</span>
          </div>
          <div className="space-y-1.5 text-sm text-[#e6decb]">
            {winnersByStage.map(({ stageNum, entries }) => (
              <div
                key={stageNum}
                className="flex items-baseline justify-between gap-2 rounded-lg bg-[#0d1814]/70 border border-[#c9a24b]/25 px-3 py-1.5"
              >
                <span className="ff-title text-xs text-[#f7e6b5] shrink-0">
                  {getStageLabel(stageNum)}:
                </span>
                <span className="text-right truncate">
                  {entries.length > 0
                    ? entries.map((e) => e.player_name).join(", ")
                    : "Pendiente"}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-1 flex justify-end text-sm text-[#c8bea8]">
            <Link href="/" className="underline hover:text-[#f7e6b5]">
              Inicio
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}