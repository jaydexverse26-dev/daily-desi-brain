interface BrandLogoProps {
  size?: number;
  className?: string;
}

/** Custom inline SVG emblem for Daily Desi Brain (zero external image dependencies). */
export function BrandLogo({ size = 32, className = '' }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#2b1e16" stroke="#F59E0B" strokeOpacity="0.6" strokeWidth="1.5" />
      <path
        d="M20 9.5C15.8 9.5 13 12.1 13 15.6C11.1 16.5 9.8 18.4 9.8 20.6C9.8 22.9 11.2 24.9 13.2 25.7C13.6 28.4 15.9 30.5 18.8 30.5H20V9.5Z"
        fill="#F59E0B"
      />
      <path
        d="M20 9.5C24.2 9.5 27 12.1 27 15.6C28.9 16.5 30.2 18.4 30.2 20.6C30.2 22.9 28.8 24.9 26.8 25.7C26.4 28.4 24.1 30.5 21.2 30.5H20V9.5Z"
        fill="#10B981"
      />
      <path
        d="M15.6 15.5C16.8 15.5 17.6 16.3 17.6 17.5M14.2 20.6C15.8 20.6 17 21.6 17.5 23M24.4 15.5C23.2 15.5 22.4 16.3 22.4 17.5M25.8 20.6C24.2 20.6 23 21.6 22.5 23"
        stroke="#1c140e"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path d="M20 12V28" stroke="#1c140e" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
