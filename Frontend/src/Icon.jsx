const iconShapes = {
  user: (
    <>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </>
  ),
  caregiver: (
    <>
      <path d="M12 21s-7-4.4-7-10.2A4.3 4.3 0 0 1 12 8.5a4.3 4.3 0 0 1 7 2.3C19 16.6 12 21 12 21Z" />
      <path d="M8.5 13h2l1.2-2.2 1.5 4 1.2-1.8h1.1" />
    </>
  ),
  scan: (
    <>
      <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
      <path d="M7 12h2l1.5-3 3 6 1.5-3H17" />
    </>
  ),
  routine: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="3" />
      <path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  memory: (
    <>
      <path d="M9.3 4.3A3 3 0 0 0 5 7.1a3 3 0 0 0 .4 5.2A3 3 0 0 0 8 17.7a3 3 0 0 0 4 2.8V4a3 3 0 0 0-2.7.3ZM14.7 4.3A3 3 0 0 1 19 7.1a3 3 0 0 1-.4 5.2 3 3 0 0 1-2.6 5.4 3 3 0 0 1-4 2.8" />
      <path d="M8 8.5h2m4 0h2M7.5 13h2m5 0h2" />
    </>
  ),
  family: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0m1.3-5.3a4.6 4.6 0 0 1 5 5.3" />
    </>
  ),
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4m-4 4 4-4 4 4" />
      <path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
    </>
  ),
  game: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M8 9v6m-3-3h6m5-1h.01M18 13h.01" />
    </>
  ),
  chat: (
    <>
      <path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-3.5-.8L4 20l1.2-3.5A7.2 7.2 0 0 1 4 12c0-4.2 3.6-7.5 8-7.5s8 2.8 8 7Z" />
      <path d="M8 12h.01M12 12h.01M16 12h.01" />
    </>
  ),
  voice: (
    <>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8" />
    </>
  ),
  medicine: (
    <>
      <path d="M8.2 4.3a4.2 4.2 0 0 1 5.9 0l5.6 5.6a4.2 4.2 0 0 1-5.9 5.9l-5.6-5.6a4.2 4.2 0 0 1 0-5.9Z" />
      <path d="m10.2 12.2 5.9-5.9" />
      <path d="M4.5 19.5h5" />
    </>
  ),
  report: (
    <>
      <path d="M4 20V4m0 16h17" />
      <path d="m7 15 4-4 3 2 5-6" />
      <path d="M16 7h3v3" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .8v.2a1.8 1.8 0 1 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.8l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.8-3h-.2a1.8 1.8 0 1 1 0-3.6h.2a1.8 1.8 0 0 0 .8-3l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.8v-.2a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3 .8l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .8 3h.2a1.8 1.8 0 1 1 0 3.6H20a1.8 1.8 0 0 0-.6 3Z" />
    </>
  ),
  location: (
    <>
      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  logout: (
    <>
      <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" />
      <path d="m15 16 4-4-4-4m4 4H9" />
    </>
  ),
  alert: (
    <>
      <path d="m12 3 9 16H3L12 3Z" />
      <path d="M12 9v4m0 3h.01" />
    </>
  ),
  restart: (
    <>
      <path d="M20 7v5h-5" />
      <path d="M19 12a7 7 0 1 1-2-5l3 5" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
    </>
  ),
};

function Icon({ name, size = 20, className = "" }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconShapes[name] || iconShapes.memory}
    </svg>
  );
}

export default Icon;
