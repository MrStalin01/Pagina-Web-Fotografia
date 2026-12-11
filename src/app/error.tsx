"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Nunca mostramos el detalle del error al visitante: queda en los logs del servidor.
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col justify-center px-5">
      <p className="eyebrow">Error</p>
      <h1 className="mt-4 font-serif text-4xl">Algo no ha ido bien.</h1>
      <button type="button" onClick={reset} className="link-underline mt-8 w-fit text-sm uppercase tracking-[0.18em]">
        Reintentar
      </button>
    </div>
  );
}
