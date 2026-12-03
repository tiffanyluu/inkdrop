import React, { useState } from "react";
import { Link, Navigate, useMatch } from "react-router";
import type { TitleResult } from "../types";
import Cover from "../components/Cover";
import TitlePreview from "../components/TitlePreview";

export default function Search() {
  const match = useMatch("/search/:sourceType/:sourceId");
  const [query, setQuery] = useState<string>("");
  const [titles, setTitles] = useState<TitleResult[] | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribedNames, setSubscribedNames] = useState<string[]>([]);
  const [subscribingNames, setSubscribingNames] = useState<string[]>([]);

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const encodedQuery: string = encodeURIComponent(query);
      const response = await fetch(`/api/titles/search?query=${encodedQuery}`);
      if (response.status === 502) {
        throw new Error("Search is unavailable. Please try again later");
      }
      if (!response.ok) {
        throw new Error(`HTTP Error! Status: ${response.status}`);
      }
      const data: TitleResult[] = await response.json();
      setTitles(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (title: TitleResult) => {
    const sourceId = title.sources[0].source_id;
    setError(null);
    setSubscribingNames((names) => [...names, sourceId]);

    try {
      const response = await fetch("/api/subscriptions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sources: title.sources,
        }),
      });
      if (!response.ok) {
        throw new Error(`HTTP Error! Status: ${response.status}`);
      }
      setSubscribedNames((names) => [...names, sourceId]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubscribingNames((names) => names.filter((name) => name !== sourceId));
    }
  };
  if (match !== null) {
    const title = titles?.find((title) =>
      title.sources.some(
        (source) =>
          source.source_type === match.params.sourceType &&
          source.source_id === match.params.sourceId,
      ),
    );
    if (title === undefined) return <Navigate to="/search" replace />;
    const sourceId = title.sources[0].source_id;
    return (
      <TitlePreview
        key={sourceId}
        title={title}
        subscribed={title.subscribed || subscribedNames.includes(sourceId)}
        subscribing={subscribingNames.includes(sourceId)}
        onSubscribe={handleSubscribe}
      />
    );
  }

  return (
    <div className="mx-auto max-w-[680px] px-4 pt-6 pb-10 md:pt-12">
      <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">
        Search
      </h1>
      <form onSubmit={handleSubmit} className="mt-5 flex gap-2.5">
        <label htmlFor="search" className="sr-only">
          Search for a series
        </label>
        <input
          id="search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a series"
          required
          className="h-12 w-full min-w-0 rounded-[10px] border border-stone-300 bg-white px-4 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-12 shrink-0 rounded-[10px] bg-accent px-5 text-[15px] font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {titles !== null && (
        <>
          <p className="mt-7 mb-2 text-[13px] text-stone-500">
            {titles.length === 1 ? "1 result" : `${titles.length} results`}
          </p>
          <ul className="border-t border-stone-100">
            {titles.map((title) => (
              <li
                key={title.sources[0].source_id}
                className="flex items-center gap-4 border-b border-stone-100 py-3.5"
              >
                <Link
                  to={`/search/${title.sources[0].source_type}/${encodeURIComponent(title.sources[0].source_id)}`}
                  className="flex min-w-0 flex-1 items-center gap-4"
                >
                  <Cover
                    titleName={title.name}
                    coverUrl={title.cover_url}
                    className="h-[72px] w-12 rounded"
                  />
                  <span className="min-w-0 flex-1 text-[15px] font-medium hover:underline">
                    {title.name}
                  </span>
                </Link>
                {title.subscribed ||
                subscribedNames.includes(title.sources[0].source_id) ? (
                  <span className="flex h-10 items-center gap-1.5 px-3 text-sm font-medium text-stone-500">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    In library
                  </span>
                ) : (
                  <button
                    onClick={() => handleSubscribe(title)}
                    disabled={subscribingNames.includes(
                      title.sources[0].source_id,
                    )}
                    className="h-10 shrink-0 rounded-lg border border-stone-500 disabled:opacity-60 px-4 text-sm font-medium text-stone-900 transition hover:border-stone-900 hover:bg-stone-200/60"
                  >
                    {subscribingNames.includes(title.sources[0].source_id)
                      ? "Subscribing…"
                      : "Subscribe"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
