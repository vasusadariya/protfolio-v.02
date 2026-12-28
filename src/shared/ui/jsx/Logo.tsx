interface LogoProps {
  size?: number | string;
  className?: string;
}

/** A V with a full stop: said and done. Inherits colour from `currentColor`. */
export default function Logo({ size = 32, className = '' }: LogoProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      fill="currentColor"
      role="img"
      aria-label="Logo"
      className={className}
    >
      <path d="M30 52 80 148 130 52" fill="none" stroke="currentColor" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="160" cy="146" r="15" />
    </svg>
  );
}
