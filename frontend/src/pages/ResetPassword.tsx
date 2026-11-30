import React, { useState } from "react";
import { useSearchParams } from "react-router";
import Logo from "../components/Logo";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [reset, setReset] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const token = searchParams.get("token");

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token, password }),
      });
      if (response.status === 400) {
        throw new Error(
          "This reset link is invalid or expired. Please request a new one.",
        );
      }
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      setReset(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="mb-8 text-stone-900">
        <Logo />
      </div>
      <div className="w-full max-w-sm">
        {reset ? (
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight">
              Password updated
            </h1>
            <p className="mt-3 text-sm text-stone-500">
              Log in with your new password.
            </p>
            <button
              onClick={() => window.location.assign("/")}
              className="mt-6 h-12 w-full rounded-[10px] bg-accent font-semibold text-white transition hover:bg-accent-dark"
            >
              Log in
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <h1 className="text-center text-2xl font-bold tracking-tight">
              Choose a new password
            </h1>

            {!token && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                This reset link is invalid.
              </p>
            )}
            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}

            <div>
              <label
                className="block text-sm font-medium text-stone-700"
                htmlFor="password"
              >
                New password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                autoComplete="new-password"
                minLength={8}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !token}
              className="mt-2 h-12 rounded-[10px] bg-accent font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60"
            >
              {loading ? "Saving..." : "Save password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
