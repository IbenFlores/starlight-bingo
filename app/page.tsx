"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, Snowflake } from "lucide-react";

const STORAGE_KEY = "starlight_bingo_card";

export default function HomePage() {
  const [playerName, setPlayerName] = useState("");
  const [savedCard, setSavedCard] = useState<{ token: string; playerName: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { token?: string; playerName?: string };
      if (!parsed.token) return;

      fetch(`/api/cards/${parsed.token}`, { cache: "no-store" })
        .then((res) => {
          if (res.ok) {
            setSavedCard({
              token: parsed.token!,
              playerName: parsed.playerName || "Jugador",
            });
          } else {
            localStorage.removeItem(STORAGE_KEY);
          }
        })
        .catch(() => {});
    } catch {}
  }, []);

  async function handleCreateCard(e: React.FormEvent) {
    e.preventDefault();
    if (!playerName.trim()) {
      setError("Ingresa tu nombre para generar tu cartilla.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/cards/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo crear la cartilla.");
        setLoading(false);
        return;
      }

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ token: data.token, playerName: data.playerName })
      );
      router.push(`/card/${data.token}`);
    } catch {
      setError("Error de conexión.");
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center p-4">
      <div className="snow-layer" />
      <div className="ff-panel relative z-10 w-full max-w-lg rounded-2xl p-8 text-center">
        <div className="flex justify-center items-center gap-3 text-[#e0be6f] mb-2">
          <Snowflake className="w-6 h-6" />
          <Sparkles className="w-7 h-7" />
          <Snowflake className="w-6 h-6" />
        </div>

        <h1 className="ff-title text-3xl md:text-4xl font-bold text-[#f7e6b5]">
          Starlight Bingo
        </h1>
        <p className="text-xl text-[#d9cfb8] mt-2 mb-6">
          Edición Navideña · Discord & Rising Stones
        </p>

        {savedCard && (
          <div className="mb-5 rounded-xl bg-[#0d1814]/90 border border-[#e0be6f]/70 p-4 space-y-2">
            <p className="text-base text-[#d9cfb8]">
              Tienes una cartilla activa como{" "}
              <span className="text-[#fff6e5] font-semibold">{savedCard.playerName}</span>
            </p>
            <Link
              href={`/card/${savedCard.token}`}
              className="ff-btn-gold inline-block rounded-lg px-5 py-2 text-sm font-bold uppercase"
            >
              Volver a mi cartilla
            </Link>
          </div>
        )}

        <form onSubmit={handleCreateCard} className="space-y-4">
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Tu nombre o nick de Discord"
            className="w-full rounded-lg px-4 py-3 text-lg bg-[#0d1814] border border-[#c9a24b] text-[#f6efe2] placeholder-[#9c927d] focus:outline-none focus:ring-2 focus:ring-[#e0be6f]"
          />

          {error && <p className="text-red-300 text-base">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="ff-btn w-full rounded-lg py-3 text-lg font-bold tracking-wider uppercase cursor-pointer disabled:opacity-60"
          >
            {loading ? "Entrando..." : "Entrar o Obtener Cartilla"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#c9a24b]/30">
          <Link
            href="/host"
            className="ff-title text-sm text-[#e0be6f] hover:text-[#fff6e5] underline underline-offset-4"
          >
            Ir al Panel del Anfitrión (Discord)
          </Link>
        </div>
      </div>
    </main>
  );
}