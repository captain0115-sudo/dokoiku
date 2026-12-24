"use client";

import { useEffect, useState } from "react";
import { sendGAEvent } from "@next/third-parties/google";
import { useDecodedLink } from "@/components/useDecodedLink";

// 期限の判定はブラウザで行う(静的生成やISRのHTMLが古いまま残っても、
// 終了したセールが表示され続けないようにするため)。サーバーのHTMLには
// <a>要素を出力しない(URLは変換した文字列で受け取る。lib/affiliateLink.ts)。
export default function SaleNoticeLink({
  encodedUrl,
  name,
  endsAt,
  endsLabel,
  page,
}: {
  encodedUrl: string;
  name: string;
  endsAt: string;
  endsLabel: string;
  page: string;
}) {
  const href = useDecodedLink(encodedUrl);
  const [active, setActive] = useState(false);
  useEffect(() => setActive(Date.now() < Date.parse(endsAt)), [endsAt]);

  if (!active) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored nofollow"
      onClick={() => sendGAEvent("event", "sale_click", { page })}
      className="flex items-center gap-3 mb-6 rounded-2xl border border-accent/30 bg-accentSoft px-4 py-3 hover:border-accent transition"
    >
      <span className="pill-button pill-button-active shrink-0 !px-3 !py-1.5 text-xs font-semibold">
        【PR】開催中
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-body font-semibold text-sm text-ink">
          {name} →
        </span>
        <span className="block text-sub text-xs font-body mt-1 leading-relaxed">
          予約は{endsLabel}まで。割引・クーポン・ポイントには条件があるため、楽天トラベルのページで確認してください。
        </span>
      </span>
    </a>
  );
}
