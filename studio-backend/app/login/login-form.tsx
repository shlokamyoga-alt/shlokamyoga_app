"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/owner-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not sign in.");
      router.replace(returnTo);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="staff-signin">
      <section className="staff-signin-card">
        <img src="/shlokam-logo.jpg" alt="Shlokam Yoga" />
        <h1>Owner sign in</h1>
        <p>Sign in to manage your Shlokam Yoga studio.</p>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <label>
              Email
              <input
                type="email"
                name="email"
                required
                autoComplete="username"
                maxLength={254}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
                maxLength={128}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" type="submit">
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </fieldset>
        </form>
      </section>
    </main>
  );
}
