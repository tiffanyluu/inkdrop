import React, { useState, useEffect, useRef } from "react";
import { Link, useMatch, useNavigate } from "react-router";
import type { SubscriptionItem } from "../types";
import Cover from "../components/Cover";
import TitleDetails from "../components/TitleDetails";
import { ListRowSkeleton, PanelSkeleton } from "../components/Skeletons";

export default function Library() {
  const match = useMatch("/library/:subscriptionPublicId");
  const subscriptionPublicId = match?.params.subscriptionPublicId;
  const navigate = useNavigate();
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[] | null>(
    null,
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [listCollapsed, setListCollapsed] = useState<boolean>(
    localStorage.getItem("libraryListCollapsed") === "true",
  );

  const [listWidth, setListWidth] = useState<number>(
    Number(localStorage.getItem("libraryListWidth") ?? 400),
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const handleToggleList = () => {
    setListCollapsed(!listCollapsed);
    localStorage.setItem("libraryListCollapsed", String(!listCollapsed));
  };

  const handleResizeStart = (event: React.PointerEvent) => {
    event.preventDefault();
    const containerLeft =
      containerRef.current?.getBoundingClientRect().left ?? 0;
    let collapsed = false;
    let width = listWidth;

    const handleMove = (moveEvent: PointerEvent) => {
      const newWidth = moveEvent.clientX - containerLeft;
      if (newWidth < 250) {
        collapsed = true;
      } else {
        collapsed = false;
        width = Math.min(newWidth, 480);
        setListWidth(width);
      }
      setListCollapsed(collapsed);
    };
    const handleUp = () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      localStorage.setItem("libraryListCollapsed", String(collapsed));
      localStorage.setItem("libraryListWidth", String(width));
    };

    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  const sidebarIcon = (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </svg>
  );

  const loadSubscriptions = async () => {
    try {
      const response = await fetch("/api/subscriptions");
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data: SubscriptionItem[] = await response.json();
      setSubscriptions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubscriptions();
  }, []);

  const newChapterSubscriptions =
    subscriptions === null
      ? []
      : subscriptions
          .filter((s) => s.has_new_chapter)
          .sort((a, b) => a.title_name.localeCompare(b.title_name));
  const caughtUpSubscriptions =
    subscriptions === null
      ? []
      : subscriptions
          .filter((s) => !s.has_new_chapter && s.latest_read_chapter !== null)
          .sort((a, b) => a.title_name.localeCompare(b.title_name));
  const notStartedSubscriptions =
    subscriptions === null
      ? []
      : subscriptions
          .filter((s) => s.latest_read_chapter === null)
          .sort((a, b) => a.title_name.localeCompare(b.title_name));
  const firstSubscription =
    newChapterSubscriptions[0] ??
    caughtUpSubscriptions[0] ??
    notStartedSubscriptions[0];

  useEffect(() => {
    if (
      subscriptionPublicId === undefined &&
      firstSubscription !== undefined &&
      window.matchMedia("(min-width: 768px)").matches
    ) {
      navigate(`/library/${firstSubscription.subscription_public_id}`, {
        replace: true,
      });
    }
  }, [subscriptionPublicId, firstSubscription, navigate]);

  const handleUnsubscribed = async () => {
    await loadSubscriptions();
    navigate("/");
  };

  if (loading)
    return (
      <div className="loading-delayed md:flex md:h-[calc(100vh-4rem)]">
        <section
          style={{ "--list-width": `${listWidth}px` } as React.CSSProperties}
          className="md:w-(--list-width) md:shrink-0 md:border-r md:border-stone-200"
        >
          <div className="px-4 pt-5 pb-2 md:pt-6 md:pl-6">
            <div className="shimmer h-7 w-28 rounded" />
          </div>
          <div className="px-2 md:px-3">
            <ListRowSkeleton />
            <ListRowSkeleton />
            <ListRowSkeleton />
            <ListRowSkeleton />
            <ListRowSkeleton />
          </div>
        </section>
        <section className="hidden md:block md:flex-1">
          <PanelSkeleton />
        </section>
      </div>
    );
  if (error && subscriptions === null)
    return (
      <div className="px-5 py-16 text-center">
        <p className="text-stone-600">Couldn't load your library.</p>
        <button
          onClick={() => {
            setError(null);
            setLoading(true);
            loadSubscriptions();
          }}
          className="mt-3 h-10 rounded-lg border border-stone-500 bg-white px-4 text-sm font-medium transition hover:border-stone-900"
        >
          Try again
        </button>
      </div>
    );

  if (subscriptions === null || subscriptions.length === 0)
    return (
      <div className="px-5 py-16 text-center">
        <h1 className="text-2xl font-bold tracking-tight">Library</h1>
        <p className="mt-3 text-stone-500">
          You're not subscribed to anything yet.
        </p>
        <Link
          to="/search"
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-white hover:bg-accent-dark"
        >
          Find a series
        </Link>
      </div>
    );

  const renderRow = (subscription: SubscriptionItem) => {
    const selected =
      subscription.subscription_public_id === subscriptionPublicId;
    return (
      <Link
        key={subscription.subscription_public_id}
        to={`/library/${subscription.subscription_public_id}`}
        className={`flex items-center gap-3.5 rounded-[10px] px-2 py-2 transition md:px-3 md:py-2.5 ${
          selected ? "md:bg-stone-200/70" : "hover:bg-stone-200/40"
        }`}
      >
        <Cover
          titleName={subscription.title_name}
          coverUrl={subscription.cover_url}
          className="h-[60px] w-10 rounded"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-stone-900">
              {subscription.title_name}
            </span>
            {subscription.has_new_chapter && (
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-stone-500">
                <span className="h-1.5 w-1.5 rounded-full bg-new" />
                Updated
              </span>
            )}
          </span>
          <span className="text-[13px] text-stone-500">
            {subscription.latest_read_chapter === null
              ? "Not started"
              : `Chapter ${Number(subscription.latest_read_chapter)}`}
          </span>
        </span>
      </Link>
    );
  };

  return (
    <div ref={containerRef} className="md:flex md:h-[calc(100vh-4rem)]">
      <section
        aria-label="Your series"
        style={{ "--list-width": `${listWidth}px` } as React.CSSProperties}
        className={`${listCollapsed ? "md:hidden" : "md:flex"} relative md:w-(--list-width) md:shrink-0 md:flex-col md:border-r md:border-stone-200 ${
          subscriptionPublicId === undefined ? "block" : "hidden"
        }`}
      >
        <div className="flex items-center justify-between px-4 pt-5 pb-2 md:pt-4 md:pr-3 md:pl-6">
          <h1 className="text-2xl font-bold tracking-tight md:text-[22px]">
            Library
          </h1>
          <div className="flex items-center gap-1">
            <span className="text-[13px] text-stone-500">
              {subscriptions.length} series
            </span>
            <button
              onClick={handleToggleList}
              aria-label="Hide list"
              title="Hide list"
              className="hidden h-11 w-11 items-center justify-center rounded-[10px] text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 md:flex"
            >
              {sidebarIcon}
            </button>
          </div>
        </div>
        <div className="px-2 pb-6 md:flex-1 md:overflow-y-auto md:px-3">
          {newChapterSubscriptions.length > 0 && (
            <>
              <h2 className="mx-2 mt-2 mb-1.5 text-xs font-semibold tracking-wider text-stone-400 uppercase md:mx-3">
                New chapters
              </h2>
              {newChapterSubscriptions.map(renderRow)}
            </>
          )}
          {caughtUpSubscriptions.length > 0 && (
            <>
              <h2 className="mx-2 mt-5 mb-1.5 text-xs font-semibold tracking-wider text-stone-400 uppercase md:mx-3">
                Caught up
              </h2>
              {caughtUpSubscriptions.map(renderRow)}
            </>
          )}
          {notStartedSubscriptions.length > 0 && (
            <>
              <h2 className="mx-2 mt-5 mb-1.5 text-xs font-semibold tracking-wider text-stone-400 uppercase md:mx-3">
                Not started
              </h2>
              {notStartedSubscriptions.map(renderRow)}
            </>
          )}
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize list"
          onPointerDown={handleResizeStart}
          className="absolute top-0 -right-1 z-10 hidden h-full w-2 cursor-col-resize transition-colors hover:bg-accent/20 md:block"
        />
      </section>

      <section
        aria-label="Selected series"
        className={`md:block md:flex-1 md:overflow-y-auto ${
          subscriptionPublicId === undefined ? "hidden" : "block"
        }`}
      >
        {listCollapsed && (
          <button
            onClick={handleToggleList}
            aria-label="Show list"
            title="Show list"
            className="mt-4 ml-6 hidden h-11 w-11 items-center justify-center rounded-[10px] text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 md:flex"
          >
            {sidebarIcon}
          </button>
        )}
        {subscriptionPublicId !== undefined && (
          <TitleDetails
            key={subscriptionPublicId}
            subscriptionPublicId={subscriptionPublicId}
            onChanged={loadSubscriptions}
            onUnsubscribed={handleUnsubscribed}
          />
        )}
      </section>
    </div>
  );
}
