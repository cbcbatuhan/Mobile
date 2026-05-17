export function PetIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 420"
      role="img"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="ab-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7B61FF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#B8A8FF" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="ab-accent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FF6B6B" />
          <stop offset="100%" stopColor="#FF9B9B" />
        </linearGradient>
      </defs>
      <rect
        x="40"
        y="48"
        width="400"
        height="300"
        rx="36"
        fill="url(#ab-grad)"
        opacity="0.18"
      />
      <circle cx="120" cy="120" r="56" fill="url(#ab-grad)" opacity="0.35" />
      <circle cx="360" cy="96" r="40" fill="url(#ab-accent)" opacity="0.35" />
      <path
        d="M152 248c18-52 78-86 136-72 44 10 76 44 88 88 6 22 6 46-2 68-10 30-34 54-64 64-48 16-102-4-132-44-22-28-32-64-26-104Z"
        fill="#ffffff"
        stroke="#7B61FF"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <ellipse cx="210" cy="232" rx="10" ry="14" fill="#1e293b" />
      <ellipse cx="268" cy="232" rx="10" ry="14" fill="#1e293b" />
      <path
        d="M220 276c16 12 36 12 52 0"
        fill="none"
        stroke="#7B61FF"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M128 200c-22-8-40-30-44-54-4-28 8-54 32-64 18-8 40-4 56 8M352 188c20-6 42 2 54 20 14 22 10 52-10 70"
        fill="none"
        stroke="#7B61FF"
        strokeWidth="8"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="332" cy="312" r="10" fill="url(#ab-accent)" />
      <circle cx="148" cy="300" r="8" fill="#7B61FF" opacity="0.55" />
    </svg>
  );
}
