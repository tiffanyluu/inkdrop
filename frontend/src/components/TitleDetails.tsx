import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router";
import type { SubscriptionDetail, TitleStatus } from "../types";
import Cover from "./Cover";
import { PanelSkeleton } from "./Skeletons";
import { useCloseOnOutsideClick } from "../useCloseOnOutsideClick";

const statusLabels: Record<TitleStatus, string> = {
  ONGOING: "Ongoing",
  COMPLETED: "Completed",
  HIATUS: "On hiatus",
  CANCELED: "Canceled",
};

interface TitleDetailsProps {
  subscriptionPublicId: string;
  onChanged: () => void;
  onUnsubscribed: () => void;
}

export default function TitleDetails({
  subscriptionPublicId,
  onChanged,
  onUnsubscribed,
}: TitleDetailsProps) {
  const [subscription, setSubscription] = useState<SubscriptionDetail | null>(
    null,
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [editingReadUrl, setEditingReadUrl] = useState<boolean>(false);
  const [editReadUrl, setEditReadUrl] = useState<string>("");
  const [moreOpen, setMoreOpen] = useState<boolean>(false);
  const [coverTint, setCoverTint] = useState<string | null>(null);
  const [editingChapter, setEditingChapter] = useState<boolean>(false);
  const [chapterInput, setChapterInput] = useState<string>("");
  const moreRef = useRef<HTMLDivElement>(null);
  const chapterInputRef = useRef<HTMLInputElement>(null);
  const cancelChapterRef = useRef<boolean>(false);

  const loadSubscription = async () => {
    try {
      const response = await fetch(
        `/api/subscriptions/${subscriptionPublicId}`,
      );
      if (response.status === 404 || response.status === 422) {
        setNotFound(true);
        return;
      }
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data: SubscriptionDetail = await response.json();
      setSubscription(data);
      setNotFound(false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubscription();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useCloseOnOutsideClick(moreRef, moreOpen, () => setMoreOpen(false));

  const handleMarkChapterRead = async (chapter: number) => {
    setError(null);
    const oldChapter = subscription?.latest_read_chapter ?? null;
    setSubscription((prev) =>
      prev === null ? prev : { ...prev, latest_read_chapter: String(chapter) },
    );
    try {
      const response = await fetch(
        `/api/subscriptions/${subscriptionPublicId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            latest_read_chapter: chapter,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(`HTTP Error! Status: ${response.status}`);
      }
      await loadSubscription();
      onChanged();
    } catch (err) {
      setSubscription((prev) =>
        prev === null ? prev : { ...prev, latest_read_chapter: oldChapter },
      );
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const handleEditReadUrl = () => {
    setEditReadUrl(subscription?.read_url ?? "");
    setEditingReadUrl(true);
  };

  const handleSaveReadUrl = async (
    event: React.SubmitEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setError(null);
    try {
      const response = await fetch(
        `/api/subscriptions/${subscriptionPublicId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            read_url: editReadUrl === "" ? null : editReadUrl,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(`HTTP Error! Status: ${response.status}`);
      }
      setEditingReadUrl(false);
      await loadSubscription();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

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

  const handleEditChapter = () => {
    setChapterInput(
      subscription?.latest_read_chapter === null || subscription === null
        ? ""
        : String(Number(subscription.latest_read_chapter)),
    );
    setEditingChapter(true);
  };

  const handleSaveChapter = async () => {
    setEditingChapter(false);
    if (cancelChapterRef.current) {
      cancelChapterRef.current = false;
      return;
    }
    if (chapterInput === "" || Number(chapterInput) < 0) return;
    if (
      subscription !== null &&
      subscription.latest_read_chapter !== null &&
      Number(chapterInput) === Number(subscription.latest_read_chapter)
    ) {
      return;
    }
    await handleMarkChapterRead(Number(chapterInput));
  };

  const handleUnsubscribe = async () => {
    if (!confirm("Unsubscribe from this series?")) return;
    setError(null);
    try {
      const response = await fetch(
        `/api/subscriptions/${subscriptionPublicId}`,
        {
          method: "DELETE",
        },
      );
      if (!response.ok) {
        throw new Error(`HTTP Error! Status: ${response.status}`);
      }
      onUnsubscribed();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const backLink = (
    <Link
      to="/"
      className="-ml-2 mb-4 inline-flex h-11 items-center gap-1 px-2 text-[15px] font-medium text-stone-900 md:hidden"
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
      Library
    </Link>
  );

  if (loading)
    return (
      <div className="loading-delayed">
        <PanelSkeleton />
      </div>
    );
  if (error && subscription === null)
    return (
      <div className="p-5 md:p-10">
        {backLink}
        <p className="text-stone-600">Couldn't load this series.</p>
        <button
          onClick={() => {
            setError(null);
            setLoading(true);
            loadSubscription();
          }}
          className="mt-3 h-10 rounded-lg border border-stone-500 bg-white px-4 text-sm font-medium transition hover:border-stone-900"
        >
          Try again
        </button>
      </div>
    );
  if (notFound || subscription === null)
    return (
      <div className="p-5 md:p-10">
        {backLink}
        <p className="text-stone-500">This series isn't in your library.</p>
      </div>
    );

  const readChapter =
    subscription.latest_read_chapter === null
      ? null
      : Number(subscription.latest_read_chapter);
  const latestChapter =
    subscription.latest_free_chapter === null
      ? null
      : Number(subscription.latest_free_chapter);

  let nextChapter = readChapter === null ? 1 : Math.floor(readChapter) + 1;
  if (latestChapter !== null && nextChapter > latestChapter) {
    nextChapter = latestChapter;
  }
  const previousChapter =
    readChapter === null ? null : Math.ceil(readChapter) - 1;
  const canGoForward =
    latestChapter !== null && (readChapter ?? 0) < latestChapter;
  const canGoBack = previousChapter !== null && previousChapter >= 0;

  const stepButtonClass =
    "flex h-11 w-8 items-center justify-center text-stone-400 transition hover:text-stone-900";

  return (
    <div
      style={coverTint === null ? undefined : { backgroundColor: coverTint }}
      className="relative isolate min-h-full px-5 pt-2 pb-10 md:px-14 md:pt-10"
    >
      {subscription.cover_url !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] overflow-hidden [mask-image:linear-gradient(to_bottom,black,transparent)]"
        >
          <img
            src={
              "/api/covers?url=" + encodeURIComponent(subscription.cover_url)
            }
            alt=""
            onLoad={handleGlowLoad}
            className="h-full w-full scale-125 object-cover opacity-35 blur-3xl"
          />
        </div>
      )}
      {backLink}
      <div ref={moreRef} className="absolute top-2 right-3 md:top-6 md:right-6">
        <button
          onClick={() => setMoreOpen(!moreOpen)}
          aria-label="More options"
          aria-expanded={moreOpen}
          className="flex h-11 w-11 items-center justify-center rounded-[10px] text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
        {moreOpen && (
          <div className="absolute right-0 z-30 mt-1 w-32 rounded-lg border border-stone-200 bg-white py-1 shadow-[0_12px_32px_rgba(24,24,27,0.12)]">
            <button
              onClick={() => {
                setMoreOpen(false);
                handleEditReadUrl();
              }}
              className="w-full px-3 py-1.5 text-left text-[13px] text-stone-700 hover:bg-stone-50"
            >
              Edit read link
            </button>
            <button
              onClick={() => {
                setMoreOpen(false);
                handleUnsubscribe();
              }}
              className="w-full px-3 py-1.5 text-left text-[13px] text-red-600 hover:bg-red-50"
            >
              Unsubscribe
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-7 lg:flex-row lg:gap-12">
        <div className="flex items-end gap-4 lg:block">
          <Cover
            titleName={subscription.title_name}
            coverUrl={subscription.cover_url}
            className="aspect-[2/3] w-[120px] rounded-md shadow-[0_1px_2px_rgba(0,0,0,0.08)] lg:w-[240px]"
          />
          <div className="flex flex-col gap-1.5 pb-1 lg:hidden">
            <h1 className="text-xl leading-tight font-bold tracking-tight">
              {subscription.title_name}
            </h1>
            <p className="text-sm text-stone-500">
              {statusLabels[subscription.title_status]}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="hidden text-3xl leading-tight font-bold tracking-tight lg:block">
            {subscription.title_name}
          </h1>
          <p className="mt-2.5 hidden text-[15px] text-stone-500 lg:block">
            {statusLabels[subscription.title_status]}
          </p>

          <div className="flex h-11 items-center gap-3 lg:mt-6">
            {editingChapter ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  chapterInputRef.current?.blur();
                }}
                className="flex items-center gap-2 text-[22px] font-semibold tracking-tight lg:text-[26px]"
              >
                <label htmlFor="chapter">Chapter</label>
                <input
                  id="chapter"
                  ref={chapterInputRef}
                  type="number"
                  min="0"
                  step="any"
                  value={chapterInput}
                  onChange={(e) => setChapterInput(e.target.value)}
                  onBlur={handleSaveChapter}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      cancelChapterRef.current = true;
                      e.currentTarget.blur();
                    }
                  }}
                  autoFocus
                  className="h-10 w-[4.5ch] [appearance:textfield] rounded-md border border-stone-300 bg-white px-1.5 tabular-nums outline-none focus:border-accent [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                {latestChapter !== null && <span>of {latestChapter}</span>}
              </form>
            ) : (
              <span className="text-[22px] font-semibold tracking-tight lg:text-[26px]">
                {readChapter === null
                  ? "Not started"
                  : `Chapter ${readChapter}`}
                {readChapter !== null &&
                  latestChapter !== null &&
                  ` of ${latestChapter}`}
              </span>
            )}
            {!editingChapter && (
              <span className="flex">
                {canGoBack && (
                  <button
                    onClick={() =>
                      previousChapter !== null &&
                      handleMarkChapterRead(previousChapter)
                    }
                    aria-label="Go back one chapter"
                    className={stepButtonClass}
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
                  </button>
                )}
                {canGoForward && (
                  <button
                    onClick={() => handleMarkChapterRead(nextChapter)}
                    aria-label="Go forward one chapter"
                    className={stepButtonClass}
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
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                )}
                <button
                  onClick={handleEditChapter}
                  aria-label="Set chapter"
                  title="Set chapter"
                  className={stepButtonClass}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-[18px] w-[18px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17 3l4 4L8 20l-6 2 2-6Z" />
                    <path d="M19 5 7 17" />
                  </svg>
                </button>
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3 lg:mt-8">
            {subscription.read_url ? (
              <a
                href={subscription.read_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center justify-center rounded-[10px] bg-accent px-5 text-sm font-semibold text-white transition hover:bg-accent-dark sm:rounded-lg"
              >
                Read
              </a>
            ) : (
              <button
                onClick={handleEditReadUrl}
                className="flex h-10 items-center justify-center rounded-[10px] bg-accent px-5 text-sm font-semibold text-white transition hover:bg-accent-dark sm:rounded-lg"
              >
                Add read link
              </button>
            )}
            {subscription.has_new_chapter && latestChapter !== null && (
              <button
                onClick={() => handleMarkChapterRead(latestChapter)}
                className="h-10 rounded-[10px] border border-stone-500 bg-white px-4 text-sm font-medium text-stone-900 transition hover:border-stone-900 sm:rounded-lg"
              >
                Mark all as read
              </button>
            )}
          </div>

          {error && (
            <p className="mt-3 text-sm text-red-700">
              Something went wrong. Try again.
            </p>
          )}

          {editingReadUrl && (
            <form
              onSubmit={handleSaveReadUrl}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="readUrl" className="sr-only">
                Read link
              </label>
              <input
                id="readUrl"
                type="url"
                value={editReadUrl}
                onChange={(e) => setEditReadUrl(e.target.value)}
                placeholder="https://..."
                autoFocus
                className="h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="h-11 rounded-lg bg-stone-900 px-4 text-sm font-semibold text-white"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingReadUrl(false)}
                  className="h-11 rounded-lg px-4 text-sm font-medium text-stone-600 hover:bg-stone-200/60"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {subscription.description && (
            <p className="mt-6 text-sm leading-relaxed whitespace-pre-line text-stone-700 lg:mt-10">
              {subscription.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
