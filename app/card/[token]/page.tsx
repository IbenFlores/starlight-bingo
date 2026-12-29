import { Suspense } from "react";
import CardClient from "./CardClient";

async function CardLoader({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CardClient token={token} />;
}

export default function CardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center p-4">
          <p className="ff-title text-xl text-[#e0be6f]">Cargando cartilla...</p>
        </main>
      }
    >
      <CardLoader params={params} />
    </Suspense>
  );
}