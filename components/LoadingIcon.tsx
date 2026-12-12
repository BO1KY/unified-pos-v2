type LoadingIconProps = {
  size?: number;
  className?: string;
  label?: string;
};

export function LoadingIcon({ size = 32, className = "", label = "Loading" }: LoadingIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role="status"
      aria-label={label}
      className={className}
      fill="none"
    >
      <style>{`
        .loading-icon-orbit {
          transform-box: view-box;
          transform-origin: 24px 24px;
          animation: loading-icon-orbit 1.8s linear infinite;
        }
        .loading-icon-core {
          transform-box: fill-box;
          transform-origin: center;
          animation: loading-icon-core 1.4s ease-in-out infinite;
        }
        @keyframes loading-icon-orbit {
          to { transform: rotate(360deg); }
        }
        @keyframes loading-icon-core {
          0%, 100% { transform: rotate(45deg) scale(0.82); opacity: 0.7; }
          50% { transform: rotate(135deg) scale(1); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .loading-icon-orbit,
          .loading-icon-core { animation: none; }
          .loading-icon-core { transform: rotate(45deg); opacity: 1; }
        }
      `}</style>
      <g className="loading-icon-orbit">
        <circle cx="24" cy="24" r="18" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.18" />
        <path
          d="M24 6a18 18 0 0 1 18 18"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <circle cx="24" cy="6" r="2.75" fill="currentColor" />
      </g>
      <rect
        className="loading-icon-core"
        x="17"
        y="17"
        width="14"
        height="14"
        rx="4"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <circle cx="24" cy="24" r="2" fill="currentColor" opacity="0.35" />
    </svg>
  );
}
