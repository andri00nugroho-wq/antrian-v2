export function KioskBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="absolute -left-56 -top-96 h-[820px] w-[820px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(146,128,238,0.22) 0%, rgba(146,128,238,0.08) 40%, rgba(146,128,238,0) 70%)",
        }}
      />
      <div
        className="absolute -bottom-80 -right-60 h-[860px] w-[860px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(225,193,98,0.24) 0%, rgba(225,193,98,0.08) 40%, rgba(225,193,98,0) 70%)",
        }}
      />
      <svg className="h-full w-full" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="bgKawungKiosk" width="72" height="72" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="#b78e1a" strokeWidth="1.2">
              <ellipse cx="36" cy="17" rx="8" ry="14" />
              <ellipse cx="36" cy="55" rx="8" ry="14" />
              <ellipse cx="17" cy="36" rx="14" ry="8" />
              <ellipse cx="55" cy="36" rx="14" ry="8" />
              <circle cx="0" cy="0" r="3" />
              <circle cx="72" cy="0" r="3" />
              <circle cx="0" cy="72" r="3" />
              <circle cx="72" cy="72" r="3" />
            </g>
            <circle cx="36" cy="36" r="2.5" fill="#b78e1a" />
          </pattern>
          <radialGradient id="bgKawungFadeG" cx="58%" cy="56%" r="72%">
            <stop offset="0" stopColor="#000" />
            <stop offset=".38" stopColor="#2a2a2a" />
            <stop offset="1" stopColor="#fff" />
          </radialGradient>
          <mask id="bgKawungMask">
            <rect width="1280" height="800" fill="url(#bgKawungFadeG)" />
          </mask>
        </defs>
        <rect width="1280" height="800" fill="url(#bgKawungKiosk)" opacity=".32" mask="url(#bgKawungMask)" />
      </svg>
    </div>
  );
}
