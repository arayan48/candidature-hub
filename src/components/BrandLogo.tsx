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
    <rect width="64" height="64" rx="14" fill="#183A27" />
    <rect x="13" y="14" width="38" height="36" rx="7" stroke="#53B879" strokeWidth="3.2" />
    <path d="M21 26H43" stroke="#53B879" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M21 35H31" stroke="#A7E3BC" strokeWidth="3.2" strokeLinecap="round" />
    <path
      d="M35 37L39 41L46 32"
      stroke="#E5F7EC"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
