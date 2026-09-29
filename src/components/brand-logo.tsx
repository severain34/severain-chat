import brandLogo from "@/assets/senganeza-logo.png";
import { cn } from "@/lib/utils";

export function BrandLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span className={cn("flex h-11 w-11 items-center justify-center overflow-hidden", className)}>
        <img
          src={brandLogo}
          alt="senganeza severain34+"
          width={1317}
          height={715}
          className="h-[72px] w-[132px] max-w-none object-contain object-top"
        />
      </span>
    );
  }

  return (
    <img
      src={brandLogo}
      alt="senganeza severain34+"
      width={1317}
      height={715}
      className={cn("h-auto w-full object-contain", className)}
    />
  );
}