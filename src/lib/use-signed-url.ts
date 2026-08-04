import { useEffect, useState } from "react";
import { getSignedUrl } from "./media";

export function useSignedUrl(bucket: string, path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      return;
    }
    getSignedUrl(bucket, path).then((value) => {
      if (active) setUrl(value);
    });
    return () => {
      active = false;
    };
  }, [bucket, path]);

  return url;
}
