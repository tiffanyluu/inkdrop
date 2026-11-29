import React, { useState } from "react";

interface SignupProps {
  onSignup: (email: string, password: string) => Promise<void>;
}

export default function Signup({ onSignup }: SignupProps) {
  const [firstName, setFirstName] = useState<string>("");
  const [lastName, setLastName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email,
          password,
        }),
      });
      if (response.status === 409) {
        throw new Error("Email already in use");
      }
      if (!response.ok) {
        throw new Error(`HTTP Error! Status: ${response.status}`);
      }
      await onSignup(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h1 className="text-center text-2xl font-bold tracking-tight">
        Create your account
      </h1>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div>
        <label
          className="block text-sm font-medium text-stone-700"
          htmlFor="firstName"
        >
          First Name
        </label>
        <input
          id="firstName"
          type="text"
          value={firstName}
          autoComplete="given-name"
          onChange={(e) => setFirstName(e.target.value)}
          required
          className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
      </div>
      <div>
        <label
          className="block text-sm font-medium text-stone-700"
          htmlFor="lastName"
        >
          Last Name
        </label>
        <input
          id="lastName"
          type="text"
          value={lastName}
          autoComplete="family-name"
          onChange={(e) => setLastName(e.target.value)}
          required
          className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
      </div>
      <div>
        <label
          className="block text-sm font-medium text-stone-700"
          htmlFor="email"
        >
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          autoComplete="username"
          onChange={(e) => setEmail(e.target.value)}
          required
          className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
      </div>
      <div>
        <label
          className="block text-sm font-medium text-stone-700"
          htmlFor="password"
        >
          Password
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
        disabled={loading}
        className="mt-2 h-12 rounded-[10px] bg-accent font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60"
      >
        {loading ? "Creating account..." : "Create Account"}
      </button>
    </form>
  );
}
