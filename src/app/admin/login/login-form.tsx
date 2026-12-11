"use client";

import { useActionState } from "react";
import type { LoginState } from "./actions";

export function LoginForm({ action }: { action: (s: LoginState, f: FormData) => Promise<LoginState> }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="mt-10 space-y-6">
      <label className="block">
        <span className="eyebrow">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          className="mt-1 w-full border-0 border-b border-line bg-transparent px-0 py-3 text-lg outline-none focus:border-ink"
        />
      </label>
      <label className="block">
        <span className="eyebrow">Contraseña</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1 w-full border-0 border-b border-line bg-transparent px-0 py-3 text-lg outline-none focus:border-ink"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full bg-ink py-4 text-xs uppercase tracking-[0.2em] text-paper transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
