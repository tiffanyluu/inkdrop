import { useState } from "react";
import { useSearchParams } from "react-router";
import Logo from "../components/Logo";

export default function Unsubscribe() {
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState<boolean>(false);
  const [unsubscribed, setUnsubscribed] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const token = searchParams.get("token");

  const handleUnsubscribe = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/email/unsubscribe?token=${encodeURIComponent(token ?? "")}`,
        { method: "POST" },
      );
      if (response.status === 404 || response.status === 422) {
        throw new Error("This unsubscribe link is invalid.");
      }
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      setUnsubscribed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10 text-center">
      <div className="mb-8 text-stone-900">
        <Logo />
      </div>
      {unsubscribed ? (
        <>
          <p className="text-stone-900">You're unsubscribed.</p>
          <p className="mt-2 text-sm text-stone-500">
            You won't get any more chapter emails. You can turn them back on
            from the account menu.
          </p>
        </>
      ) : (
        <>
          <p className="text-stone-900">Stop getting new chapter emails?</p>
          <button
            onClick={handleUnsubscribe}
            disabled={loading || !token}
            className="mt-5 h-12 rounded-[10px] bg-accent px-6 font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60"
          >
            {loading ? "Unsubscribing..." : "Unsubscribe"}
          </button>
          {!token && (
            <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              This unsubscribe link is invalid.
            </p>
          )}
          {error && (
            <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}
