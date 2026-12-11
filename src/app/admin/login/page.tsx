import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { login } from "./actions";

export const metadata: Metadata = {
  title: "Acceso",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <p className="font-serif text-3xl">Fot.drew</p>
        <p className="eyebrow mt-2">Panel privado</p>
        <LoginForm action={login} />
      </div>
    </main>
  );
}
