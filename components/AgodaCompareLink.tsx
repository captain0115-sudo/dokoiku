"use client";

import { sendGAEvent } from "@next/third-parties/google";

/**
 * 同じ日程でアゴダの検索結果を開く比較リンク(2026-10-06追加、A8.net経由のPRリンク)。
 * 価格はAPIで取得できないため表示しない。クリックはGA4の`agoda_click`で計測する。
 */
export default function AgodaCompareLink({
  href,
  areaName,
  cityName,
  position,
}: {
  href: string;
  areaName: string;
  cityName: string;
  /** 一覧の上・途中・下のどこか。GA4で位置別のクリックを比べるために送る(2026-10-06) */
  position: "top" | "inline" | "bottom";
}) {
  const onClick = () =>
    sendGAEvent("event", "agoda_click", { area: areaName, position });

  // 2026-12-04: 直近28日でagoda_clickが0件だった。上の小さな文字リンクは
  // 気づかれにくいため、どの位置もボタン調にし、一覧の途中にも置く。
  return (
    <div className="px-5 py-3 border-y border-line bg-bg">
      <p className="text-sub text-[10px] font-mono mb-2">
        【PR】予約サイトで料金が違うことがあります
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={onClick}
        className="pill-button pill-button-inactive inline-flex items-center gap-1 !px-4 !py-2 text-xs font-mono font-semibold"
      >
        同じ日程で{cityName}周辺の宿をアゴダでも見る →
      </a>
    </div>
  );
}
