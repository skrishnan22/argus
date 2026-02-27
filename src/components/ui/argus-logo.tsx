"use client";

import { cn } from "@/lib/utils";

interface ArgusLogoProps {
  className?: string;
  size?: number;
}

export function ArgusLogo({ className, size = 32 }: ArgusLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("", className)}
    >
      {/* Outer feather shape */}
      <ellipse
        cx="32"
        cy="32"
        rx="28"
        ry="24"
        fill="url(#featherGradient)"
        opacity="0.15"
      />

      {/* Middle ring - teal */}
      <ellipse
        cx="32"
        cy="32"
        rx="20"
        ry="17"
        fill="none"
        stroke="url(#tealGradient)"
        strokeWidth="3"
        opacity="0.6"
      />

      {/* Inner ring - emerald */}
      <ellipse
        cx="32"
        cy="32"
        rx="13"
        ry="11"
        fill="url(#emeraldGradient)"
        opacity="0.8"
      />

      {/* Eye white/iris area */}
      <ellipse
        cx="32"
        cy="32"
        rx="8"
        ry="7"
        fill="url(#irisGradient)"
      />

      {/* Pupil */}
      <circle
        cx="32"
        cy="32"
        r="3.5"
        fill="#0d1117"
      />

      {/* Light reflection */}
      <circle
        cx="30"
        cy="30"
        r="1.5"
        fill="white"
        opacity="0.9"
      />

      {/* Subtle outer glow dots - representing the 100 eyes */}
      <circle cx="32" cy="6" r="1.5" fill="url(#tealGradient)" opacity="0.5" />
      <circle cx="48" cy="12" r="1.2" fill="url(#tealGradient)" opacity="0.4" />
      <circle cx="56" cy="24" r="1.5" fill="url(#tealGradient)" opacity="0.5" />
      <circle cx="56" cy="40" r="1.2" fill="url(#tealGradient)" opacity="0.4" />
      <circle cx="48" cy="52" r="1.5" fill="url(#tealGradient)" opacity="0.5" />
      <circle cx="32" cy="58" r="1.2" fill="url(#tealGradient)" opacity="0.4" />
      <circle cx="16" cy="52" r="1.5" fill="url(#tealGradient)" opacity="0.5" />
      <circle cx="8" cy="40" r="1.2" fill="url(#tealGradient)" opacity="0.4" />
      <circle cx="8" cy="24" r="1.5" fill="url(#tealGradient)" opacity="0.5" />
      <circle cx="16" cy="12" r="1.2" fill="url(#tealGradient)" opacity="0.4" />

      <defs>
        <linearGradient id="featherGradient" x1="32" y1="8" x2="32" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0d9488" />
        </linearGradient>

        <linearGradient id="tealGradient" x1="12" y1="32" x2="52" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2dd4bf" />
          <stop offset="0.5" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0d9488" />
        </linearGradient>

        <linearGradient id="emeraldGradient" x1="19" y1="21" x2="45" y2="43" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10b981" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>

        <radialGradient id="irisGradient" cx="32" cy="32" r="8" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fcd34d" />
          <stop offset="0.6" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#d97706" />
        </radialGradient>
      </defs>
    </svg>
  );
}

// Simplified monochrome version for small sizes / favicon
export function ArgusLogoMono({ className, size = 24 }: ArgusLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("", className)}
    >
      <ellipse
        cx="32"
        cy="32"
        rx="20"
        ry="17"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        opacity="0.4"
      />
      <ellipse
        cx="32"
        cy="32"
        rx="12"
        ry="10"
        fill="currentColor"
        opacity="0.2"
      />
      <circle
        cx="32"
        cy="32"
        r="5"
        fill="currentColor"
      />
    </svg>
  );
}
