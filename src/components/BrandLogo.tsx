import React from 'react';

interface BrandLogoProps {
  size?: number;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="14" fill="#2563EB" />
    <rect x="14" y="15" width="36" height="34" rx="6" stroke="#FFFFFF" strokeWidth="3.2" />
    <path d="M22 26H42" stroke="#BFDBFE" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M22 35H30" stroke="#BFDBFE" strokeWidth="3.2" strokeLinecap="round" />
    <path
      d="M35 37L39 41L46 32"
      stroke="#FFFFFF"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
