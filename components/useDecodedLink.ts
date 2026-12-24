"use client";

import { useEffect, useState } from "react";
import { decodeLink } from "@/lib/affiliateLink";

/** 表示後にだけ元のURLを返す。サーバーのHTMLではundefined(hrefなし)になる */
export function useDecodedLink(encoded: string): string | undefined {
  const [href, setHref] = useState<string>();
  useEffect(() => setHref(decodeLink(encoded)), [encoded]);
  return href;
}
