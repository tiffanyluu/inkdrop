export default function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <path
          d="M12 2.5c-.3 0-.6.15-.78.4C9.3 5.6 5.5 10.9 5.5 14.5a6.5 6.5 0 0 0 13 0c0-3.6-3.8-8.9-5.72-11.6A.95.95 0 0 0 12 2.5z"
          fill="currentColor"
        />
      </svg>
      <span className="text-[17px] font-semibold tracking-tight">inkdrop</span>
    </span>
  );
}
