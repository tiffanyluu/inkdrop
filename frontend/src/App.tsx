import { useState, useEffect } from "react";
import Signup from "./components/Signup";
import Login from "./components/Login";
import ForgotPassword from "./components/ForgotPassword";
import Logo from "./components/Logo";
import NotificationBell from "./components/NotificationBell";
import UserMenu from "./components/UserMenu";
import Search from "./pages/Search";
import Library from "./pages/Library";
import Notifications from "./pages/Notifications";
import Unsubscribe from "./pages/Unsubscribe";
import ResetPassword from "./pages/ResetPassword";
import { Routes, Route, Link, useLocation } from "react-router";
import type { UnseenCount, User } from "./types";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showSignup, setShowSignup] = useState<boolean>(false);
  const [showForgotPassword, setShowForgotPassword] = useState<boolean>(false);
  const [unseenCount, setUnseenCount] = useState<number>(0);
  const location = useLocation();

  const fetchUser = async () => {
    try {
      const response = await fetch("/api/auth/me");
      if (response.status === 401) {
        return;
      }
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data: User = await response.json();
      setUser(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (email: string, password: string) => {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });
    if (response.status === 401) {
      throw new Error("Invalid email or password");
    }
    if (response.status === 429) {
      throw new Error("Too many login attempts. Try again in 15 minutes.");
    }
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    await fetchUser();
  };

  const handleLogout = async () => {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      setUser(null);
    } catch {
      window.alert("Couldn't log out. Try again.");
    }
  };

  const handleEmailDigestChange = async (emailDigestEnabled: boolean) => {
    try {
      const response = await fetch("/api/email/digest", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email_digest_enabled: emailDigestEnabled }),
      });
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      setUser((prev) =>
        prev ? { ...prev, email_digest_enabled: emailDigestEnabled } : prev,
      );
    } catch {
      window.alert("Couldn't update email settings. Try again.");
    }
  };

  const fetchUnseenCount = async () => {
    const response = await fetch("/api/notifications/unseen-count");
    if (!response.ok) {
      return;
    }
    const data: UnseenCount = await response.json();
    setUnseenCount(data.count);
  };

  useEffect(() => {
    fetchUser();
  }, []);

  useEffect(() => {
    if (user !== null) {
      fetchUnseenCount();
    }
  }, [user]);

  const onLibrary =
    location.pathname === "/" || location.pathname.startsWith("/library");
  const onSearch = location.pathname.startsWith("/search");

  if (location.pathname === "/unsubscribe") return <Unsubscribe />;
  if (location.pathname === "/reset-password") return <ResetPassword />;
  if (loading)
    return (
      <div className="splash" role="status" aria-label="Loading">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <clipPath id="splash-ink-clip">
            <rect className="splash-ink" width="24" height="24" />
          </clipPath>
          <path
            d="M12 2.5c-.3 0-.6.15-.78.4C9.3 5.6 5.5 10.9 5.5 14.5a6.5 6.5 0 0 0 13 0c0-3.6-3.8-8.9-5.72-11.6A.95.95 0 0 0 12 2.5z"
            fill="#1c1917"
            clipPath="url(#splash-ink-clip)"
          />
          <path
            d="M12 2.5c-.3 0-.6.15-.78.4C9.3 5.6 5.5 10.9 5.5 14.5a6.5 6.5 0 0 0 13 0c0-3.6-3.8-8.9-5.72-11.6A.95.95 0 0 0 12 2.5z"
            fill="none"
            stroke="#1c1917"
            strokeWidth="1.2"
          />
        </svg>
        <span>inkdrop</span>
      </div>
    );
  if (error)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
        <p className="text-stone-600">Couldn't reach inkdrop.</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-3 h-10 rounded-lg border border-stone-500 bg-white px-4 text-sm font-medium transition hover:border-stone-900"
        >
          Try again
        </button>
      </div>
    );
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
        <div className="mb-8 text-stone-900">
          <Logo />
        </div>
        <div className="w-full max-w-sm">
          {showForgotPassword ? (
            <>
              <ForgotPassword />
              <p className="mt-6 text-center text-sm text-stone-500">
                Remember your password?{" "}
                <button
                  onClick={() => setShowForgotPassword(false)}
                  className="font-medium text-stone-900 hover:underline"
                >
                  Log in
                </button>
              </p>
            </>
          ) : showSignup ? (
            <>
              <Signup onSignup={handleLogin} />
              <p className="mt-6 text-center text-sm text-stone-500">
                Have an account?{" "}
                <button
                  onClick={() => setShowSignup(false)}
                  className="font-medium text-stone-900 hover:underline"
                >
                  Log in
                </button>
              </p>
            </>
          ) : (
            <>
              <Login
                onLogin={handleLogin}
                onForgotPassword={() => setShowForgotPassword(true)}
              />
              <p className="mt-6 text-center text-sm text-stone-500">
                New to inkdrop?{" "}
                <button
                  onClick={() => setShowSignup(true)}
                  className="font-medium text-stone-900 hover:underline"
                >
                  Create an account
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-paper text-stone-900">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-stone-200 bg-paper pr-2 pl-4 md:px-6">
        <div className="flex items-center gap-10">
          <Link to="/" className="text-stone-900">
            <Logo />
          </Link>
          <nav className="hidden gap-7 text-sm md:flex">
            <Link
              to="/"
              className={
                onLibrary
                  ? "font-semibold text-stone-900"
                  : "text-stone-500 hover:text-stone-900"
              }
            >
              Library
            </Link>
            <Link
              to="/search"
              className={
                onSearch
                  ? "font-semibold text-stone-900"
                  : "text-stone-500 hover:text-stone-900"
              }
            >
              Search
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-1 md:gap-2">
          <NotificationBell
            unseenCount={unseenCount}
            onSeen={fetchUnseenCount}
          />
          <UserMenu
            firstName={user.first_name}
            emailDigestEnabled={user.email_digest_enabled}
            onEmailDigestChange={handleEmailDigestChange}
            onLogout={handleLogout}
          />
        </div>
      </header>

      <main className="pb-16 md:pb-0">
        <Routes>
          <Route element={<Library />}>
            <Route path="/" element={null} />
            <Route path="/library/:subscriptionPublicId" element={null} />
          </Route>
          <Route element={<Search />}>
            <Route path="/search" element={null} />
            <Route path="/search/:sourceType/:sourceId" element={null} />
          </Route>
          <Route
            path="/notifications"
            element={<Notifications onSeen={fetchUnseenCount} />}
          />
          <Route
            path="*"
            element={
              <p className="py-20 text-center text-stone-500">Page not found</p>
            }
          />
        </Routes>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t border-stone-200 bg-paper md:hidden"
      >
        <Link
          to="/"
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${
            onLibrary
              ? "font-semibold text-stone-900"
              : "font-medium text-stone-400"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-[22px] w-[22px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 19.5V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14.5" />
            <path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20" />
          </svg>
          Library
        </Link>
        <Link
          to="/search"
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${
            onSearch
              ? "font-semibold text-stone-900"
              : "font-medium text-stone-400"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-[22px] w-[22px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          Search
        </Link>
      </nav>
    </div>
  );
}
