function BrandMark({ className = "" }) {
  const classes = ["brand-mark", className].filter(Boolean).join(" ");

  return (
    <svg
      className={classes}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M24 39C18.2 35.1 9 28.7 9 19.5a8 8 0 0 1 14.8-4.3 8 8 0 0 1 15.2 4.3C39 28.7 29.8 35.1 24 39Z"
        fill="#dff5ee"
        stroke="#087c72"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M14.7 27v-8l4.6 5.2 4.7-5.7 4.7 5.7 4.6-5.2v8"
        fill="none"
        stroke="#087c72"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.6"
      />
      <path
        d="M24 14.9v-1.6"
        fill="none"
        stroke="#6b7eae"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <circle cx="24" cy="12" r="2.5" fill="#6b7eae" />
    </svg>
  );
}

export default BrandMark;
