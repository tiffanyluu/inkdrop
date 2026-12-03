import React, { useState, useEffect } from "react";
import { Link } from "react-router";
import type { TitlePreviewDetail, TitleResult } from "../types";
import Cover from "./Cover";
import { PanelSkeleton } from "./Skeletons";
import { statusLabels } from "../statusLabels";

interface TitlePreviewProps {
  title: TitleResult;
  subscribed: boolean;
  subscribing: boolean;
  onSubscribe: (title: TitleResult) => void;
}

export default function TitlePreview({
  title,
  subscribed,
  subscribing,
  onSubscribe,
}: TitlePreviewProps) {
  const [preview, setPreview] = useState<TitlePreviewDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [coverTint, setCoverTint] = useState<string | null>(null);
  const source =
    title.sources.find((source) => source.source_type === "ATHREA") ??
    title.sources[0];

  const loadPreview = async () => {
    try {
      const response = await fetch(
        `/api/titles/preview?source_id=${encodeURIComponent(source.source_id)}&source_type=${source.source_type}`,
      );
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data: TitlePreviewDetail = await response.json();
      setPreview(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGlowLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d");
      if (context === null) return;
      context.drawImage(event.currentTarget, 0, 0, 1, 1);
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
      setCoverTint(`rgba(${red}, ${green}, ${blue}, 0.07)`);
    } catch {
      setCoverTint(null);
    }
  };

  const backLink = (
    <Link
      to="/search"
      className="-ml-2 mb-4 inline-flex h-11 items-center gap-1 px-2 text-[15px] font-medium text-stone-900"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
      Search
    </Link>
  );

  if (loading)
    return (
      <div className="loading-delayed">
        <PanelSkeleton />
      </div>
    );
  if (error || preview === null)
    return (
      <div className="px-5 pt-2 pb-10 md:px-14 md:pt-10">
        {backLink}
        <p className="text-stone-500">Couldn't load this series.</p>
        <button
          onClick={() => {
            setError(null);
            setLoading(true);
            loadPreview();
          }}
          className="mt-3 h-10 rounded-lg border border-stone-500 bg-white px-4 text-sm font-medium transition hover:border-stone-900"
        >
          Try again
        </button>
      </div>
    );

  return (
    <div
      style={coverTint === null ? undefined : { backgroundColor: coverTint }}
      className="relative isolate min-h-full px-5 pt-2 pb-10 md:px-14 md:pt-10"
    >
      {preview.cover_url !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] overflow-hidden [mask-image:linear-gradient(to_bottom,black,transparent)]"
        >
          <img
            src={"/api/covers?url=" + encodeURIComponent(preview.cover_url)}
            alt=""
            onLoad={handleGlowLoad}
            className="h-full w-full scale-125 object-cover opacity-35 blur-3xl"
          />
        </div>
      )}
      {backLink}
      <div className="flex flex-col gap-7 lg:flex-row lg:gap-12">
        <div className="flex items-end gap-4 lg:block">
          <Cover
            titleName={preview.name}
            coverUrl={preview.cover_url}
            className="aspect-[2/3] w-[120px] rounded-md shadow-[0_1px_2px_rgba(0,0,0,0.08)] lg:w-[240px]"
          />
          <div className="flex flex-col gap-1.5 pb-1 lg:hidden">
            <h1 className="text-xl leading-tight font-bold tracking-tight">
              {preview.name}
            </h1>
            <p className="text-sm text-stone-500">
              {statusLabels[preview.title_status]}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="hidden text-3xl leading-tight font-bold tracking-tight lg:block">
            {preview.name}
          </h1>
          <p className="mt-2.5 hidden text-[15px] text-stone-500 lg:block">
            {statusLabels[preview.title_status]}
          </p>

          <div className="flex items-center gap-4 lg:mt-6">
            {subscribed ? (
              <span className="flex h-11 items-center gap-1.5 text-sm font-medium text-stone-500">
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
                onClick={() => onSubscribe(title)}
                disabled={subscribing}
                className="h-11 rounded-[10px] bg-accent px-5 text-[15px] font-semibold text-white transition hover:bg-accent-dark disabled:opacity-60"
              >
                {subscribing ? "Subscribing…" : "Subscribe"}
              </button>
            )}
            {preview.latest_free_chapter !== null && (
              <span className="text-[15px] text-stone-500">
                {Math.floor(Number(preview.latest_free_chapter)) === 1
                  ? "1 chapter"
                  : `${Math.floor(Number(preview.latest_free_chapter))} chapters`}
              </span>
            )}
          </div>

          {preview.description && (
            <p className="mt-6 text-sm leading-relaxed whitespace-pre-line text-stone-700 lg:mt-10">
              {preview.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
