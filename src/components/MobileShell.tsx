import React from "react";

interface MobileShellProps {
  children: React.ReactNode;
  className?: string;
  fixedHeight?: boolean;
}

export function MobileShell({
  children,
  className = "",
  fixedHeight = false,
}: MobileShellProps) {
  return (
    <div
      className={`${
        fixedHeight ? "h-dvh overflow-hidden" : "min-h-dvh"
      } w-full bg-[#eef2ef] flex justify-center`}
    >
      <div
        className={`w-full max-w-[480px] ${
          fixedHeight ? "h-dvh overflow-hidden" : "min-h-dvh"
        } bg-white border-x border-[#dde5e0] shadow-sm relative flex flex-col ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
