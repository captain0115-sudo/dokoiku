import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import HotelCard from "@/components/HotelCard";
import SeijinAreaRetry from "@/components/SeijinAreaRetry";
import ShareButtons from "@/components/ShareButtons";
import AgodaCompareLink from "@/components/AgodaCompareLink";
import SaleNotice from "@/components/SaleNotice";
import { findPrefecture, type Prefecture } from "@/lib/prefectures";
import { searchVacantHotelsByArea, type HotelResult } from "@/lib/rakuten";
import { runWithConcurrencyLimit } from "@/lib/concurrency";
import { nightsBetween, resolvePastDateRange } from "@/lib/dates";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.dokoiku.tokyo";

// 年末年始特集の次、2027年の成人の日3連休特集(2026-12-04着手)。
// 1/9(土)チェックイン〜1/11(月・成人の日)チェックアウトの2泊を基準日程とする。
// /newyear2027と同じ設計を踏襲する。
const THEME_CHECKIN_DATE = "2027-01-09";
const THEME_CHECKOUT_DATE = "2027-01-11";

// これまでの特集と重複しない6エリア。検索は県庁所在地の周辺(半径3km)のため、
// 本文では県内の温泉地やスキー場に泊まれるとは書かないこと。
const FEATURED_CODES = [
  "aomori",
  "yamagata",
  "gunma",
  "wakayama",
  "kagawa",
  "kumamoto",
];

// ページは事前生成せず初回アクセス時に生成 → 1時間キャッシュ(ISR)。
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "成人の日3連休(1/9〜1/11)空室ホテル特集 | どこいく",
  description:
    "2027年1月9日〜11日、成人の日の3連休の2泊。青森・山形・群馬・和歌山・香川・熊本の県庁所在地周辺で今空いているホテルを価格順にまとめました。日付から探すホテル検索「どこいく」。",
  alternates: { canonical: "/seijin2027" },
  openGraph: {
    title: "成人の日3連休 空室ホテル特集 | どこいく",
    description:
      "1月9日〜11日の3連休、青森・山形・群馬・和歌山・香川・熊本の県庁所在地周辺で今空いているホテルを価格順に一覧表示。",
  },
  // openGraphのみだとX(旧Twitter)共有時にlayout.tsxのtwitter(トップページ固定文言)が
  // 出てしまう不具合(2026-11-29、エリアページ側で発見)のため明示指定。
  twitter: {
    title: "成人の日3連休 空室ホテル特集 | どこいく",
    description:
      "1月9日〜11日の3連休、青森・山形・群馬・和歌山・香川・熊本の県庁所在地周辺で今空いているホテルを価格順に一覧表示。",
  },
};

type AreaSection = {
  pref: Prefecture;
  hotels: HotelResult[];
  fetchFailed: boolean;
};

export default async function Seijin2027Page() {
  const { checkinDate: CHECKIN_DATE, checkoutDate: CHECKOUT_DATE } =
    resolvePastDateRange(THEME_CHECKIN_DATE, THEME_CHECKOUT_DATE);

  const prefectures = FEATURED_CODES.map((code) => findPrefecture(code)).filter(
    (p): p is Prefecture => p !== undefined
  );

  const settled = await runWithConcurrencyLimit(
    prefectures.map(
      (pref) => () =>
        searchVacantHotelsByArea({
          checkinDate: CHECKIN_DATE,
          checkoutDate: CHECKOUT_DATE,
          areaLat: pref.lat,
          areaLng: pref.lng,
          homeLat: pref.lat,
          homeLng: pref.lng,
          guests: { adults: 1 },
        })
    ),
    // 6エリア同時取得は楽天API側の429(レート制限)を誘発しやすいことが
    // /obon2026・/silverweek2026・/sportsday2026で確認済みのため、
    // 同じく完全逐次(1)で実行する。
    1
  );

  const sections: AreaSection[] = prefectures.map((pref, i) => {
    const result = settled[i];
    if (result.status !== "fulfilled") {
      return { pref, hotels: [], fetchFailed: true };
    }
    const hotels = [...result.value]
      .sort((a, b) => a.hotelMinCharge - b.hotelMinCharge)
      .slice(0, 4);
    return { pref, hotels, fetchFailed: false };
  });

  const nights = nightsBetween(CHECKIN_DATE, CHECKOUT_DATE);
  const pageUrl = `${siteUrl}/seijin2027`;
  const allListedHotels = sections.flatMap((s) => s.hotels);

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "どこいく", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: "成人の日3連休 空室ホテル特集",
        item: pageUrl,
      },
    ],
  };

  // 実際に取得できた空室ホテルのみを構造化データ化する(架空の在庫を作らない)
  const itemListJsonLd =
    allListedHotels.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListOrder: "https://schema.org/ItemListOrderAscending",
          numberOfItems: allListedHotels.length,
          itemListElement: allListedHotels.map((hotel, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: {
              "@type": "LodgingBusiness",
              name: hotel.hotelName,
              url: `${pageUrl}#hotel-${hotel.hotelNo}`,
              image: hotel.hotelImageUrl,
              ...(hotel.reviewAverage != null && hotel.reviewCount != null
                ? {
                    aggregateRating: {
                      "@type": "AggregateRating",
                      ratingValue: hotel.reviewAverage,
                      reviewCount: hotel.reviewCount,
                      bestRating: 5,
                    },
                  }
                : {}),
              geo: {
                "@type": "GeoCoordinates",
                latitude: hotel.latitude,
                longitude: hotel.longitude,
              },
              makesOffer: {
                "@type": "Offer",
                price: hotel.hotelMinCharge,
                priceCurrency: "JPY",
                url: `${pageUrl}#hotel-${hotel.hotelNo}`,
                availability: "https://schema.org/InStock",
              },
            },
          })),
        }
      : null;

  return (
    <main className="max-w-3xl mx-auto px-4 py-14">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {itemListJsonLd && (
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
        />
      )}

      <div className="mb-8">
        <Link href="/">
          <Logo />
        </Link>
      </div>

      <p className="font-mono text-sub text-xs tracking-wideLabel mb-2 uppercase">
        {CHECKIN_DATE} 〜 {CHECKOUT_DATE}({nights}泊)の例
      </p>
      <h1 className="font-display font-black text-3xl text-ink mb-3">
        成人の日3連休 空室ホテル特集
      </h1>
      <p className="text-sub font-body text-sm leading-relaxed mb-8">
        2027年1月9日(土)〜1月11日(月・成人の日)、3連休の2泊です。
        ここでは青森・山形・群馬・和歌山・香川・熊本の6県について、県庁所在地の周辺で現在空室のあるホテルを
        価格の安い順にまとめました。掲載しているのは実際に取得できた空室のみです。
        ご自身の日程・行き先で探したい場合は、下のボタンからトップページの検索フォームを
        お使いください(このページの日付が自動で入力された状態で開きます)。
        {CHECKIN_DATE !== THEME_CHECKIN_DATE && (
          <>
            <br />
            ※{THEME_CHECKIN_DATE}は既に過去の日付のため、実際の検索条件は
            {CHECKIN_DATE}〜{CHECKOUT_DATE}に自動で切り替えています。
          </>
        )}
      </p>

      <SaleNotice page="seijin2027" />

      <div className="mb-10 flex flex-wrap items-center gap-3">
        <Link
          href={`/?checkin=${CHECKIN_DATE}&checkout=${CHECKOUT_DATE}`}
          className="inline-block px-6 py-3 rounded-full bg-accent text-white font-display font-bold text-sm hover:brightness-110 transition"
        >
          この日程で自分の行き先を検索する
        </Link>
        <ShareButtons
          url={pageUrl}
          text="成人の日3連休 空室ホテル特集 | どこいく"
        />
      </div>

      {sections.map(({ pref, hotels, fetchFailed }) => {
        // エリアページと同じアゴダ比較リンク(PR)。楽天の空室取得に失敗した
        // エリアや0件のエリアでも、同じ日程で他社を確認できるように出す。
        const agodaLink = (
          <AgodaCompareLink
            search={{
              middleClassCode: pref.middleClassCode,
              checkinDate: CHECKIN_DATE,
              nights,
              adults: 1,
            }}
            areaName={pref.name}
            cityName={pref.capital.replace(/市$/, "")}
            position="bottom"
          />
        );

        return (
        <section key={pref.middleClassCode} className="mb-10">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="font-display font-bold text-ink text-lg">
              {pref.name}
              <span className="text-sub font-body font-normal text-sm ml-2">
                {/* 検索は県庁所在地の周辺3kmのため、温泉地等の紹介文は出さない */}
                {pref.capital}周辺
              </span>
            </h2>
            <Link
              href={`/areas/${pref.middleClassCode}`}
              className="text-accent text-xs font-mono underline shrink-0 whitespace-nowrap"
            >
              {pref.name}をもっと見る →
            </Link>
          </div>

          {fetchFailed && (
            <SeijinAreaRetry
              areaCode={pref.middleClassCode}
              prefName={pref.name}
              nights={nights}
            />
          )}

          {!fetchFailed && hotels.length === 0 && (
            <p className="text-sub font-body text-xs bg-surface border border-line rounded-xl p-4">
              この日程では、{pref.name}で条件に合う空室が見つかりませんでした。
            </p>
          )}

          {hotels.length > 0 && (
            <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
              <div className="px-3 divide-y divide-line">
                {hotels.map((hotel) => (
                  <HotelCard
                    key={hotel.hotelNo}
                    hotel={hotel}
                    nights={nights}
                    distanceLabel={`${pref.capital}の中心部から`}
                  />
                ))}
              </div>
              {agodaLink}
            </div>
          )}

          {hotels.length === 0 && agodaLink && (
            <div className="mt-3 border border-line rounded-xl overflow-hidden">
              {agodaLink}
            </div>
          )}
        </section>
        );
      })}

      <section>
        <h2 className="font-display font-bold text-ink text-base mb-4">
          他の都道府県から探す
        </h2>
        <Link href="/" className="pill-button pill-button-inactive text-xs">
          47都道府県の一覧を見る
        </Link>
      </section>
    </main>
  );
}
