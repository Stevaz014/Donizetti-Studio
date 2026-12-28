interface DonizettiLogoProps {
  className?: string;
}

/**
 * Custom emblem for Donizetti Studio:
 * A stylized tuning fork (diapason) flanked by subtle acoustic waves,
 * honoring Gaetano Donizetti and vocal precision.
 */
export function DonizettiLogo({ className = "w-8 h-8" }: DonizettiLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <rect
        width="36"
        height="36"
        rx="8"
        fill="#1c1f24"
        stroke="#323741"
        strokeWidth="1"
      />
      {/* Subtle acoustic arcs */}
      <path
        d="M9.5 13.5C8 15.8 8 19.2 9.5 21.5"
        stroke="#8b7344"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M26.5 13.5C28 15.8 28 19.2 26.5 21.5"
        stroke="#8b7344"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Diapason / Tuning Fork */}
      <path
        d="M14.5 9V17.5C14.5 19.433 16.067 21 18 21C19.933 21 21.5 19.433 21.5 17.5V9"
        stroke="#d4a853"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M18 21V27.5"
        stroke="#d4a853"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="18" cy="27.5" r="1.5" fill="#d4a853" />
    </svg>
  );
}
