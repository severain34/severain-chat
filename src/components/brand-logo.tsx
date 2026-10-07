import brandLogo from "@/assets/senganeza-logo.png";
import { cn } from "@/lib/utils";

export function BrandLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden",
        compact ? "h-11 w-11" : "h-24 w-24",
        className,
      )}
      role="img"
      aria-label="App logo"
    >
      <img
        src={brandLogo}
        alt=""
        width={1317}
        height={715}
        className="absolute left-1/2 top-0 h-[140%] w-auto max-w-none -translate-x-1/2 object-contain"
      />
    </span>
  );
}