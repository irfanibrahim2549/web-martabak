import React from "react";

interface BrandLogoProps {
  className?: string;
  variant?: "on-dark" | "on-light";
  height?: number;
}

export function BrandLogo({
  className = "",
  variant = "on-dark",
  height = 36,
}: BrandLogoProps) {
  const src =
    variant === "on-light"
      ? "/assets/icons/brand-logo-darktext.png"
      : "/assets/icons/brand-logo.png";

  return (
    <div className={`flex items-center shrink-0 ${className}`}>
      <img
        src={src}
        alt="Martabak Madura MANTAB"
        crossOrigin="anonymous"
        style={{ height: `${height}px`, width: "auto" }}
        className="object-contain block shrink-0"
      />
    </div>
  );
}
