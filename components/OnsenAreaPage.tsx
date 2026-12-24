import { cache, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import AreaSummary from "@/components/AreaSummary";
import SaleNotice from "@/components/SaleNotice";
import TravelExtras from "@/components/TravelExtras";
import AreaHotelList from "@/components/AreaHotelList";
import DatePriceTable, { type DatePrice } from "@/components/DatePriceTable";
import AgodaCompareLink from "@/components/AgodaCompareLink";
import ShareButtons from "@/components/ShareButtons";

import { findPrefecture } from "@/lib/prefectures";
import { findOnsenArea, ONSEN_AREAS, type OnsenArea } from "@/lib/onsenAreas";
import {
  searchVacantHotelsByAreaWithTotal,
  type HotelResult,
} from "@/lib/rakuten";
import {
  thisWeekendRange,
  upcomingNights,
  nightsBetween,
  formatMonthDay,
  formatJstDateTime,
} from "@/lib/dates";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.dokoiku.tokyo";

const LIST_SIZE = 15;
// 温泉旅行は2名以上が多く、1名では予約できない宿も多いため、大人2名1室で調べる。
// 金額は2名分の合計になるので、表示箇所には必ず PRICE_NOTE を併記する。
const ADULTS = 2;
const PRICE_NOTE = "大人2名1室の合計";
/** APIの応答に半径の外の施設が混じることがあるため、表示前に許容する誤差(km) */
const RADIUS_TOLERANCE_KM = 0.3;

/** 日付別の最安値を出す日数(明日から) */
const PRICE_DAYS = 7;
/**
 * 楽天APIのレート制限(429)を避けるため、1日分ずつ間隔を空けて取得する
 * (2026-12-24の実測: 同時2件・間隔なしでは429で10〜18秒かかり、欠ける日が出た)。
 */
const PRICE_INTERVAL_MS = 1000;
/** これより速い応答はキャッシュから返ったとみなし、間隔を空けない */
const CACHED_RESPONSE_MS = 40;

function searchOnsen(area: OnsenArea, checkinDate: string, checkoutDate: string) {
  return searchVacantHotelsByAreaWithTotal({
    checkinDate,
    checkoutDate,
    areaLat: area.lat,
    areaLng: area.lng,
    homeLat: area.lat,
    homeLng: area.lng,
    guests: { adults: ADULTS },
    filters: { onsen: true },
    searchRadiusKm: area.radiusKm,
  });
}

function withinRange(area: OnsenArea, hotels: HotelResult[]) {
  return hotels.filter((h) => h.distanceKm <= area.radiusKm + RADIUS_TOLERANCE_KM);
}

async function loadDatePrices(area: OnsenArea): Promise<DatePrice[]> {
  const prices: DatePrice[] = [];
  for (const { checkinDate, checkoutDate } of upcomingNights(PRICE_DAYS)) {
    const startedAt = Date.now();
    try {
      const result = await searchOnsen(area, checkinDate, checkoutDate);
      const open = withinRange(area, result.hotels)
        .filter((h) => !h.sharedOrRestricted)
        .sort((x, y) => x.hotelMinCharge - y.hotelMinCharge);
      prices.push({ checkinDate, cheapest: open[0] ?? null, fetchedAt: result.fetchedAt });
    } catch {
      prices.push({ checkinDate, failed: true });
    }
    if (Date.now() - startedAt > CACHED_RESPONSE_MS) {
      await new Promise((resolve) => setTimeout(resolve, PRICE_INTERVAL_MS));
    }
  }
  return prices;
}

/** 取得に数秒かかることがあるため、ページ本体とは別に後から差し込む */
async function OnsenDatePrices({ area }: { area: OnsenArea }) {
  return (
    <DatePriceTable
      areaName={area.name}
      dates={await loadDatePrices(area)}
      priceNote={PRICE_NOTE}
    />
  );
}

const loadOnsen = cache(async (slug: string) => {
  const area = findOnsenArea(slug);
  if (!area) return null;
  const { checkinDate, checkoutDate } = thisWeekendRange();

  let hotels: HotelResult[] = [];
  let totalCount: number | null = null;
  let fetchedAt = new Date();
  let fetchFailed = false;

  try {
    const result = await searchOnsen(area, checkinDate, checkoutDate);
    const inRange = withinRange(area, result.hotels);
    hotels = inRange.sort((a, b) => a.hotelMinCharge - b.hotelMinCharge);
    // 範囲外を除いた場合は、楽天側の件数が表示条件と一致しないため出さない
    totalCount = inRange.length === result.hotels.length ? result.totalCount : null;
    fetchedAt = result.fetchedAt;
  } catch {
    fetchFailed = true;
  }

  return { checkinDate, checkoutDate, hotels, totalCount, fetchedAt, fetchFailed };
});

export async function buildOnsenMetadata(slug: string): Promise<Metadata> {
  const area = findOnsenArea(slug);
  if (!area) return {};

  // 2026-12-24: 検索語の大半が「(温泉地名) 格安ホテル/旅館 安い/宿泊 安い」だったため、
  // 「安い」「旅館・ホテル」と、このページで分かること(日付別の最安値)を入れた。
  const title = `${area.name}の安い宿を探す｜旅館・ホテルの日付別最安値と空室 - どこいく`;
  const data = await loadOnsen(slug);
  const cheapest = data?.hotels.find((h) => !h.sharedOrRestricted);
  const lead =
    data && cheapest
      ? `${formatMonthDay(data.checkinDate)}泊は${PRICE_NOTE}¥${cheapest.hotelMinCharge.toLocaleString()}〜(${formatJstDateTime(data.fetchedAt)}時点)。`
      : "";
  const description = `${lead}${area.name}の周辺(半径${area.radiusKm}km)の温泉旅館・ホテルを、日付別の最安値と、今週末の安い順で比べられます。`;

  return {
    title,
    description,
    alternates: { canonical: `/onsen/${area.slug}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function OnsenAreaPage({ slug }: { slug: string }) {
  const area = findOnsenArea(slug);
  const data = await loadOnsen(slug);
  if (!area || !data) notFound();

  const pref = findPrefecture(area.prefCode);
  if (!pref) notFound();

  const { checkinDate, checkoutDate, fetchedAt, fetchFailed, totalCount } = data;
  const hotels = data.hotels.slice(0, LIST_SIZE);
  const nights = nightsBetween(checkinDate, checkoutDate);
  const pageUrl = `${siteUrl}/onsen/${area.slug}`;
  const heading = `${area.name}の安い宿と空室状況`;

  const agodaSearch = {
    cityId: area.agodaCityId,
    checkinDate,
    nights,
    adults: ADULTS,
  };
  const agodaLinkFor = (position: "top" | "inline" | "bottom") => (
    <AgodaCompareLink
      search={agodaSearch}
      areaName={area.name}
      cityName={area.agodaCityName}
      position={position}
    />
  );

  const faqItems = [
    {
      q: "表示されている料金は1人分ですか?",
      a: `いいえ。大人2名で1室を利用する場合の、2名分を合わせた1泊の料金です。最終的な金額と空室は、予約ページ(楽天トラベル)でご確認ください。`,
    },
    {
      q: "どの範囲の宿が表示されますか?",
      a: `${area.name}の中心付近から半径${area.radiusKm}km以内で、楽天トラベルの温泉宿条件に合い、空室のある施設です。町の境界とは一致しないため、周辺の地区の宿が含まれることや、離れた場所の宿が含まれないことがあります。`,
    },
    {
      q: "ほかの日程や人数で調べるには?",
      a: `明日から${PRICE_DAYS}日間は「日付別の最安値」で比べられます。それ以外の日程や人数は、各宿の「楽天トラベルで空室を確認」から予約ページを開き、日付と人数を変更してください。宿の一覧は今週末の土曜日から1泊、大人2名の条件で表示しています。`,
    },
  ];

  const jsonLdBlocks = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "どこいく", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "温泉地から探す", item: `${siteUrl}/onsen` },
        { "@type": "ListItem", position: 3, name: heading, item: pageUrl },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: heading,
      url: pageUrl,
      inLanguage: "ja",
      dateModified: fetchedAt.toISOString(),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqItems.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
    // 実際に取得できた空室のみを構造化データ化する(架空の在庫を作らない)
    hotels.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListOrder: "https://schema.org/ItemListOrderAscending",
          numberOfItems: hotels.length,
          itemListElement: hotels.map((hotel, index) => ({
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
      : null,
  ];

  const others = ONSEN_AREAS.filter((a) => a.slug !== area.slug);

  return (
    <main className="max-w-3xl mx-auto px-4 py-10">
      {jsonLdBlocks.map(
        (block, i) =>
          block && (
            <script
              key={i}
              type="application/ld+json"
              // eslint-disable-next-line react/no-danger
              dangerouslySetInnerHTML={{ __html: JSON.stringify(block) }}
            />
          )
      )}

      <div className="mb-6">
        <Link href="/">
          <Logo />
        </Link>
      </div>

      <h1 className="font-display font-black text-2xl sm:text-3xl text-ink mb-2">
        {heading}
      </h1>
      <p className="text-sub font-body text-xs sm:text-sm mb-4">
        {formatMonthDay(checkinDate)}〜{formatMonthDay(checkoutDate)}({nights}
        泊)・大人2名1室・半径{area.radiusKm}km以内の温泉宿・価格が安い順
      </p>

      <SaleNotice page={`onsen:${area.slug}`} />

      <AreaSummary
        title={`この日の${area.name}まとめ`}
        hotels={data.hotels}
        totalCount={totalCount}
        fetchedAt={fetchedAt}
        priceNote={PRICE_NOTE}
      />

      <Suspense
        fallback={
          <p className="bg-surface border border-line rounded-2xl p-5 mb-6 text-sub font-body text-sm min-h-[420px]">
            明日から{PRICE_DAYS}日間の最安値を確認しています…
          </p>
        }
      >
        <OnsenDatePrices area={area} />
      </Suspense>

      {/* 2026-12-09: ページ最下部(宿一覧・主要CTAの後)のみの配置だと到達率が低いため、
          宿一覧より前に移動(文言・リンク先・計測コードは変更しない)。 */}
      <TravelExtras prefCode={area.prefCode} page={`onsen:${area.slug}`} />

      {fetchFailed && (
        <div className="border border-red-200 bg-red-50 rounded-xl p-4 text-red-600 text-sm font-body mb-8">
          現在、空室情報の取得に失敗しています。しばらくしてから再度アクセスしてください。
        </div>
      )}

      {!fetchFailed && hotels.length === 0 && (
        <div className="bg-surface border border-line rounded-2xl overflow-hidden text-center text-sub font-body text-sm mb-8">
          <p className="p-8">
            この日程では、条件に合う温泉宿の空室が見つかりませんでした。
          </p>
          <div className="text-left">{agodaLinkFor("bottom")}</div>
        </div>
      )}

      {hotels.length > 0 && (
        <AreaHotelList
          heading={`${area.name}の空室がある宿(安い順${hotels.length}件)`}
          hotels={hotels}
          nights={nights}
          distanceLabel={`${area.name}の中心付近から`}
          areaLabel={area.name}
          priceNote={PRICE_NOTE}
          agodaLinkFor={agodaLinkFor}
        />
      )}

      <div className="mb-8 flex flex-wrap items-center gap-3">
        <Link
          href={`/areas/${pref.middleClassCode}`}
          className="inline-block px-6 py-3 rounded-full bg-accent text-white font-display font-bold text-sm hover:brightness-110 transition"
        >
          {pref.capital}周辺の宿も見る
        </Link>
        <ShareButtons url={pageUrl} text={`${heading} | どこいく`} />
      </div>

      {area.official && (
        <p className="text-sub font-body text-xs mb-6">
          {area.name}の観光情報:{" "}
          <a
            href={area.official.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-ink"
          >
            {area.official.name}
          </a>
        </p>
      )}

      <section className="mb-10">
        <h2 className="font-display font-bold text-ink text-base mb-3">
          よくある質問
        </h2>
        <div className="flex flex-col gap-3">
          {faqItems.map((item) => (
            <details
              key={item.q}
              className="rounded-2xl border border-line bg-surface p-4 group"
            >
              <summary className="font-body font-semibold text-sm text-ink cursor-pointer list-none flex items-center justify-between gap-2">
                {item.q}
                <span className="text-sub text-xs font-mono shrink-0 group-open:rotate-180 transition-transform">
                  ▼
                </span>
              </summary>
              <p className="text-sub text-xs font-body leading-relaxed mt-2">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display font-bold text-ink text-base mb-3">
          ほかの温泉地
        </h2>
        <div className="flex flex-wrap gap-2">
          {others.map((a) => (
            <Link
              key={a.slug}
              href={`/onsen/${a.slug}`}
              className="pill-button pill-button-inactive text-xs"
            >
              {a.name}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
