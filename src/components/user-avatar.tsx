import { useSignedUrl } from "@/lib/use-signed-url";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function UserAvatar({
  name,
  path,
  size = 44,
  online = false,
  className,
}: {
  name: string;
  path?: string | null | undefined;
  size?: number;
  online?: boolean;
  className?: string;
}) {
  const url = useSignedUrl("avatars", path);

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border border-border bg-muted font-display text-sm font-semibold text-muted-foreground"
        aria-hidden={false}
      >
        {url ? (
          <img src={url} alt={name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span style={{ fontSize: size * 0.34 }}>{initials(name || "?")}</span>
        )}
      </div>
      {online && (
        <span className="absolute right-0 bottom-0 block h-3 w-3 rounded-full border-2 border-background bg-online" />
      )}
    </div>
  );
}
