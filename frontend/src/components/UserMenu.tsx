import { useState, useRef } from "react";
import { useCloseOnOutsideClick } from "../useCloseOnOutsideClick";

interface UserMenuProps {
  firstName: string;
  onLogout: () => void;
}

export default function UserMenu({ firstName, onLogout }: UserMenuProps) {
  const [open, setOpen] = useState<boolean>(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useCloseOnOutsideClick(wrapperRef, open, () => setOpen(false));

  return (
    <div ref={wrapperRef} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex h-11 w-11 items-center justify-center"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-200 text-[13px] font-semibold text-stone-700">
          {firstName.charAt(0).toUpperCase()}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-1 w-26 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-[0_12px_32px_rgba(24,24,27,0.12)]">
          <button
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="w-full px-4 py-2 text-left text-sm text-stone-600 hover:bg-stone-50 hover:text-stone-900"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
