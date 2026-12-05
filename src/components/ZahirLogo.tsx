interface ZahirLogoProps {
  className?: string;
  gradientId?: string;
  monochrome?: boolean;
}

export function ZahirLogo({
  className = 'h-6 w-6',
  gradientId = 'zahirLogoGrad',
  monochrome = false,
}: ZahirLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {!monochrome && (
        <defs>
          <linearGradient
            id={gradientId}
            x1="8"
            y1="8"
            x2="56"
            y2="56"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="50%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
      )}

      {/* Sleek geometric outer shield frame */}
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="16"
        fill={monochrome ? 'currentColor' : `url(#${gradientId})`}
        fillOpacity={monochrome ? '0.18' : '1'}
      />

      {/* Bold, sharp geometric Z mark */}
      <path
        d="M19 19.5H45L45 25.5L27.5 39H45V45H19V39L36.5 25.5H19V19.5Z"
        fill="#FFFFFF"
      />

      {/* Precision diagonal accent cut */}
      <path
        d="M41.5 19.5H45V25.5L38 30.8L41.5 19.5Z"
        fill="#BAE6FD"
        fillOpacity="0.45"
      />
    </svg>
  );
}
