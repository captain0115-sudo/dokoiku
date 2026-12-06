"use client";

import { useEffect, useState } from "react";
import { sendGAEvent } from "@next/third-parties/google";

/**
 * 移動手段・ツアーのA8.net広告(2026-12-04追加、同日に提携完了した案件)。
 * href・文言・計測画像はA8の「広告リンク作成」で発行された値をそのまま使う。
 * 地域に合わないものは出さない。
 */
type Offer = {
  kind: "bus" | "rentacar" | "flight_hotel" | "ski";
  text: string;
  a8mat: string;
  pixelHost: string;
  show: (prefCode: string | undefined, now: Date) => boolean;
};

// 航空機で向かうことが多い地域だけに、航空券+宿泊を出す
const FLIGHT_AREAS = [
  "hokkaido",
  "aomori",
  "akita",
  "tokushima",
  "kagawa",
  "ehime",
  "kochi",
  "fukuoka",
  "saga",
  "nagasaki",
  "kumamoto",
  "oita",
  "miyazaki",
  "kagoshima",
  "okinawa",
];

const OFFERS: Offer[] = [
  {
    kind: "flight_hotel",
    text: "国内航空券＋宿泊【TRAVEL WEST】",
    a8mat: "4BIIO1+8G8IWI+4R2M+HV7V6",
    pixelHost: "www13.a8.net",
    show: (pref) => !pref || FLIGHT_AREAS.includes(pref),
  },
  {
    kind: "ski",
    text: "北海道スキーならお任せください【ニーズツアー】",
    a8mat: "4BIIO1+59XAR6+AD2+3N008I",
    pixelHost: "www18.a8.net",
    // 冬の案内なので2027年3月末まで
    show: (pref, now) =>
      pref === "hokkaido" && now < new Date("2027-04-01T00:00:00+09:00"),
  },
  {
    kind: "bus",
    text: "夜行・高速バスの予約なら【エアトリ】",
    a8mat: "4BIIO1+8J7OXE+AD2+3H18R6",
    pixelHost: "www17.a8.net",
    show: (pref) => pref !== "okinawa",
  },
  {
    kind: "rentacar",
    text: "格安レンタカーを一括検索するならエアトリ",
    a8mat: "4BIIO1+8JT4J6+AD2+2TAOV6",
    pixelHost: "www17.a8.net",
    show: () => true,
  },
];

export default function TravelExtras({
  prefCode,
  page,
}: {
  /** 地域が決まらないページ(トップ・特集)では省略する */
  prefCode?: string;
  page: string;
}) {
  // サーバーのHTMLにはリンクを出さない(巡回プログラムの空クリックを避ける)
  const [offers, setOffers] = useState<Offer[]>([]);
  useEffect(() => {
    const now = new Date();
    setOffers(OFFERS.filter((o) => o.show(prefCode, now)));
  }, [prefCode]);

  if (offers.length === 0) return null;

  return (
    <aside className="mb-8 rounded-2xl border border-line bg-surface p-4">
      <p className="font-body font-semibold text-sm text-ink mb-3">
        【PR】旅の移動手段もあわせて確認
      </p>
      <ul className="flex flex-wrap gap-2">
        {offers.map((o) => (
          <li key={o.kind}>
            <a
              href={`https://px.a8.net/svt/ejp?a8mat=${o.a8mat}`}
              target="_blank"
              rel="nofollow sponsored noopener noreferrer"
              onClick={() =>
                sendGAEvent("event", "transport_click", { kind: o.kind, page })
              }
              className="pill-button pill-button-inactive inline-flex items-center gap-1 !px-4 !py-2 text-xs font-mono font-semibold"
            >
              {o.text} →
            </a>
            {/* A8の表示計測画像 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              width={1}
              height={1}
              alt=""
              src={`https://${o.pixelHost}/0.gif?a8mat=${o.a8mat}`}
              className="inline"
            />
          </li>
        ))}
      </ul>
      <p className="text-sub text-[10px] font-body mt-2">
        リンク先は各社の予約サイトです。料金と条件はリンク先で確認してください。
      </p>
    </aside>
  );
}
