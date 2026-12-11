import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[1800px] flex-col justify-center px-5 pt-32 md:px-10">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-4 font-serif text-title tracking-tight">Esta página no existe.</h1>
      <Link href="/" className="link-underline mt-8 w-fit text-sm uppercase tracking-[0.18em]">Volver al inicio</Link>
    </div>
  );
}
