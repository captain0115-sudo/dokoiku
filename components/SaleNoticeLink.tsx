"use client";

import { useEffect, useState } from "react";
import { sendGAEvent } from "@next/third-parties/google";

// 期限の判定はブラウザで行う(静的生成やISRのHTMLが古いまま残っても、
// 終了したセールが表示され続けないようにするため)。サーバーのHTMLには
// 出力しないので、巡回プログラムがアフィリエイトリンクをたどることもない。
export default function SaleNoticeLink({
  href,
  name,
  endsAt,
  endsLabel,
  page,
}: {
  href: string;
  name: string;
  endsAt: string;
  endsLabel: string;
  page: string;
}) {
  const [active, setActive] = useState(false);
  useEffect(() => setActive(Date.now() < Date.parse(endsAt)), [endsAt]);

  if (!active) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored nofollow"
      onClick={() => sendGAEvent("event", "sale_click", { page })}
      className="block mb-6 rounded-2xl border border-line bg-surface px-4 py-3 hover:border-accent hover:bg-accentSoft transition"
    >
      <span className="block font-body font-semibold text-sm text-ink">
        【PR】{name} 開催中 →
      </span>
      <span className="block text-sub text-xs font-body mt-1 leading-relaxed">
        予約は{endsLabel}まで。割引・クーポン・ポイントには条件があるため、楽天トラベルのページで確認してください。
      </span>
    </a>
  );
}
