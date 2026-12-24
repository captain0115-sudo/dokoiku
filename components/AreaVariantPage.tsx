import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import AreaSummary from "@/components/AreaSummary";
import AreaHotelList from "@/components/AreaHotelList";
import AgodaCompareLink from "@/components/AgodaCompareLink";
import SaleNotice from "@/components/SaleNotice";
import TravelExtras from "@/components/TravelExtras";

import ShareButtons from "@/components/ShareButtons";
import {
  findPrefecture,
  regionKeyForPrefecture,
  prefecturesInRegion,
  searchCenterName,
  REGION_LABELS,
  type RegionKey,
  type Prefecture,
} from "@/lib/prefectures";
import {
  searchVacantHotelsByAreaWithTotal,
  type HotelResult,
} from "@/lib/rakuten";
import { nightsBetween, formatMonthDay, formatJstDateTime } from "@/lib/dates";
import { onsenAreasInPrefecture } from "@/lib/onsenAreas";
import {
  AREA_VARIANTS,
  AREA_VARIANT_LIST,
  type AreaVariant,
  type AreaVariantKey,
} from "@/lib/areaVariants";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.dokoiku.tokyo";

const LIST_SIZE = 15;

/**
 * 関連都道府県リンクの試験実装(2026-12-23、社長室の研究ノート
 * 「経営と営業の研究ノート」2026-12-22の提案に基づく)。
 * 既存の「地方の他の都道府県」セクション(regionKeyが同じ県、最大3件)に加えて、
 * (a)地理的に隣接しているが地方区分(lib/prefectures.tsのregion)が異なるため
 * 上記セクションに出てこない県、かつ(b)実際の最安値を併記して比較できる県を
 * 少数(最大2件)だけ本文中に追加する。全都道府県に展開する前の試験のため、
 * 対象は静岡県・長野県の週末(main)バリエーションのみに限定する。
 * 価格は必ずloadAreaで実際に取得した値を使い、取得に失敗した県は表示しない
 * (架空の価格を作らない)。
 */
const PILOT_RELATED_PREFECTURE_CODES: Record<string, string[]> = {
  shizuoka: ["yamanashi", "nagano"],
  nagano: ["shizuoka", "gifu"],
};

/**
 * 空室の取得。generateMetadata(説明文の最安値)とページ本体で同じ結果を使うため、
 * React cacheでリクエスト内の呼び出しを1回にまとめる。
 */
const loadArea = cache(async (code: string, variantKey: AreaVariantKey) => {
  const pref = findPrefecture(code);
  if (!pref) return null;
  const variant = AREA_VARIANTS[variantKey];
  const { checkinDate, checkoutDate } = variant.dateRange();

  let hotels: HotelResult[] = [];
  let totalCount = 0;
  let fetchedAt = new Date();
  let fetchFailed = false;

  try {
    const result = await searchVacantHotelsByAreaWithTotal({
      checkinDate,
      checkoutDate,
      areaLat: pref.lat,
      areaLng: pref.lng,
      homeLat: pref.lat,
      homeLng: pref.lng,
      guests: { adults: 1 },
      filters: variant.filters,
    });
    hotels = [...result.hotels].sort(
      (a, b) => a.hotelMinCharge - b.hotelMinCharge
    );
    totalCount = result.totalCount;
    fetchedAt = result.fetchedAt;
    // 「◯円以下」を明示するバリエーション(例: budget)では、楽天APIのmaxCharge
    // フィルタ基準(1部屋あたりの目安額)と実際に表示する金額(人数条件に
    // 一致した実料金)が乖離することがあるため、実際に表示する金額の側でも
    // 再度絞り込み、誇大な表示を防ぐ(lib/areaVariants.ts の maxDisplayCharge参照)。
    if (variant.maxDisplayCharge != null) {
      hotels = hotels.filter((h) => h.hotelMinCharge <= variant.maxDisplayCharge!);
    }
  } catch {
    fetchFailed = true;
  }

  return {
    checkinDate,
    checkoutDate,
    hotels,
    totalCount,
    fetchFailed,
    fetchedAt,
  };
});

/** 都道府県コード+バリエーションから generateMetadata 用のMetadataを組み立てる */
export async function buildAreaMetadata(
  code: string,
  variant: AreaVariant
): Promise<Metadata> {
  const pref = findPrefecture(code);
  if (!pref) return {};

  const title = variant.buildTitle(pref);
  const data = await loadArea(code, variant.key);
  const cheapest = data?.hotels.find((h) => !h.sharedOrRestricted);
  // 検索結果に実際の最安値を出してクリックされやすくする。金額は古くなりうるので、
  // 宿泊日と取得日を必ず併記する。
  const lead =
    data && cheapest
      ? `${formatMonthDay(data.checkinDate)}泊はドミトリー等を除く最安¥${cheapest.hotelMinCharge.toLocaleString()}〜(${formatJstDateTime(data.fetchedAt)}時点)。`
      : "";
  const description = `${lead}${variant.buildDescription(pref)}`;

  return {
    title,
    description,
    alternates: { canonical: `/areas/${pref.middleClassCode}${variant.pathSuffix}` },
    openGraph: { title, description },
    // openGraphだけでなくtwitterも明示しないと、Next.jsのmetadata継承で
    // ルートlayout.tsxのtwitter(トップページ固定文言)がそのまま使われてしまい、
    // X(旧Twitter)でこのページのURLを共有した際にカードのタイトル・説明文が
    // 全ページ共通の汎用文言になってしまう不具合があった(2026-11-29発見)。
    twitter: { title, description },
  };
}

type Props = { code: string; variant: AreaVariant };

export default async function AreaVariantPage({ code, variant }: Props) {
  const pref = findPrefecture(code);
  const data = await loadArea(code, variant.key);
  if (!pref || !data) notFound();

  const center = searchCenterName(pref);
  const regionKey = regionKeyForPrefecture(pref.middleClassCode);
  const regionLabel = regionKey ? REGION_LABELS[regionKey] : undefined;
  const neighbors = regionKey
    ? prefecturesInRegion(regionKey)
        .filter((p) => p.middleClassCode !== pref.middleClassCode)
        .slice(0, 3)
    : [];

  const { checkinDate, checkoutDate, fetchFailed, totalCount, fetchedAt } = data;
  const hotels = data.hotels.slice(0, LIST_SIZE);

  // 関連都道府県リンクの試験実装(上記PILOT_RELATED_PREFECTURE_CODES参照)。
  // 対象の2県のみ、実際の最安値を併記した比較リンクを生成する。
  const cheapestOf = (list: HotelResult[]) =>
    list.find((h) => !h.sharedOrRestricted)?.hotelMinCharge ?? null;
  const pilotTargetCodes =
    variant.key === "weekend"
      ? PILOT_RELATED_PREFECTURE_CODES[pref.middleClassCode] ?? []
      : [];
  const pilotRelatedPrefectures =
    pilotTargetCodes.length > 0
      ? (
          await Promise.all(
            pilotTargetCodes.map(async (targetCode) => {
              const targetPref = findPrefecture(targetCode);
              if (!targetPref) return null;
              const targetData = await loadArea(targetCode, variant.key);
              if (!targetData || targetData.fetchFailed) return null;
              const targetCheapest = cheapestOf(targetData.hotels);
              if (targetCheapest == null) return null;
              return { pref: targetPref, cheapest: targetCheapest };
            })
          )
        ).filter(
          (v): v is { pref: Prefecture; cheapest: number } => v != null
        )
      : [];
  const ownCheapest = cheapestOf(data.hotels);
  const nights = nightsBetween(checkinDate, checkoutDate);
  const agodaSearch = {
    middleClassCode: pref.middleClassCode,
    checkinDate,
    nights,
    adults: 1,
  };
  const agodaCity = pref.capital.replace(/市$/, "");
  const agodaLinkFor = (position: "top" | "inline" | "bottom") => (
    <AgodaCompareLink
      search={agodaSearch}
      areaName={pref.name}
      cityName={agodaCity}
      position={position}
    />
  );

  const pageUrl = `${siteUrl}/areas/${pref.middleClassCode}${variant.pathSuffix}`;
  const heading = variant.buildHeading(pref.name);
  const introExtra = variant.buildIntroExtra(pref);
  const onsenAreas = onsenAreasInPrefecture(pref.middleClassCode);
  const otherVariants = AREA_VARIANT_LIST.filter((v) => v.key !== variant.key);
  // 検索フォームへの導線。トップの地方指定は都道府県単位ではなく地方まとめての
  // 検索になるため、ボタンの文言もそれに合わせる(2026-12-04)。
  const searchHref = `/?mode=region&prefill=${pref.middleClassCode}&checkin=${checkinDate}&checkout=${checkoutDate}${
    variant.maxDisplayCharge != null ? `&maxCharge=${variant.maxDisplayCharge}` : ""
  }${variant.filters?.onsen ? "&onsen=1" : ""}`;

  // LLMO/差別化対応(2026-10-02): 「直接検索との違い」FAQを全ページ共通で先頭に追加する。
  const commonFaq = [
    {
      q: `楽天トラベルなどで直接${pref.name}を検索するのと何が違いますか?`,
      a: `楽天トラベル等の通常の検索は、先に行き先を1つ決めてから日程を指定する仕組みです。どこいくのトップページでは、日付と起点からの範囲(距離または地方)を指定すると、複数の都道府県の空室(各県庁所在地の周辺)を1回の検索でまたいで価格順に比較できます。このページの対象は、${center}の中心部から半径3km以内です。`,
    },
  ];
  const faqItems = [...commonFaq, ...(variant.buildFaq?.(pref) ?? [])];

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "どこいく", item: siteUrl },
      { "@type": "ListItem", position: 2, name: heading, item: pageUrl },
    ],
  };

  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: heading,
    url: pageUrl,
    inLanguage: "ja",
    dateModified: fetchedAt.toISOString(),
  };

  // 実際に取得できた空室のみを構造化データ化する(架空の在庫を作らない)
  const itemListJsonLd =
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
      : null;

  const jsonLdBlocks = [breadcrumbJsonLd, webPageJsonLd, itemListJsonLd, faqJsonLd];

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
        泊)・大人1名・{center}の中心部から半径3km・価格が安い順
      </p>

      <nav aria-label={`${pref.name}の他の探し方`} className="flex flex-wrap gap-2 mb-4">
        {otherVariants.map((v) => (
          <Link
            key={v.key}
            href={`/areas/${pref.middleClassCode}${v.pathSuffix}`}
            className="pill-button pill-button-inactive text-xs"
          >
            {v.navLabel}
          </Link>
        ))}
      </nav>

      {onsenAreas.length > 0 && (
        <p className="text-sub font-body text-xs mb-4">
          {pref.name}の温泉地の宿:{" "}
          {onsenAreas.map((a, i) => (
            <span key={a.slug}>
              {i > 0 && "・"}
              <Link href={`/onsen/${a.slug}`} className="underline hover:text-ink">
                {a.name}
              </Link>
            </span>
          ))}
        </p>
      )}

      <SaleNotice page={`area:${pref.middleClassCode}${variant.pathSuffix}`} />

      {/* maxChargeで絞るページは楽天側の件数と表示条件が一致しないため件数を出さない */}
      <AreaSummary
        title={`この日の${center}周辺まとめ`}
        hotels={data.hotels}
        totalCount={variant.maxDisplayCharge == null ? totalCount : null}
        fetchedAt={fetchedAt}
      />

      {/* 2026-12-09: 従来はページ最下部(宿一覧・主要CTAの後)のみに配置しており、
          agoda_click/transport_clickとも28日間0件が続いていた。到達率を上げるため
          宿一覧より前に移動(文言・リンク先・計測コードは変更しない)。 */}
      <TravelExtras
        prefCode={pref.middleClassCode}
        page={`area:${pref.middleClassCode}${variant.pathSuffix}`}
      />

      {fetchFailed && (
        <div className="border border-red-200 bg-red-50 rounded-xl p-4 text-red-600 text-sm font-body mb-8">
          現在、空室情報の取得に失敗しています。しばらくしてから再度アクセスしてください。
        </div>
      )}

      {!fetchFailed && hotels.length === 0 && (
        <div className="bg-surface border border-line rounded-2xl p-8 text-center text-sub font-body text-sm mb-8">
          {variant.emptyMessage}
          {/* 2026-11-15: 空室0件時に離脱させないための代替導線。リンク先の在庫数は
              未確認のため「件数」等は書かず架空の情報を作らない。 */}
          {(neighbors.length > 0 || variant.key !== "onsen") && (
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {neighbors.map((n) => (
                <Link
                  key={n.middleClassCode}
                  href={`/areas/${n.middleClassCode}${variant.pathSuffix}`}
                  className="pill-button pill-button-inactive text-xs"
                >
                  {n.name}で探す
                </Link>
              ))}
              {variant.key !== "onsen" && (
                <Link
                  href={`/areas/${pref.middleClassCode}/onsen`}
                  className="pill-button pill-button-inactive text-xs"
                >
                  {pref.name}の温泉宿を探す
                </Link>
              )}
            </div>
          )}
          <div className="mt-4 -mx-8 -mb-8 text-left">{agodaLinkFor("bottom")}</div>
        </div>
      )}

      {hotels.length > 0 && (
        <AreaHotelList
          heading={variant.buildResultsHeading(pref, hotels.length)}
          hotels={hotels}
          nights={nights}
          distanceLabel={`${center}の中心部から`}
          areaLabel={pref.name}
          agodaLinkFor={agodaLinkFor}
        />
      )}

      <div className="mb-8 flex flex-wrap items-center gap-3">
        <Link
          href={searchHref}
          className="inline-block px-6 py-3 rounded-full bg-accent text-white font-display font-bold text-sm hover:brightness-110 transition"
        >
          日程を変えて探す
          {regionLabel && `(${regionLabel}地方をまとめて検索)`}
        </Link>
        <ShareButtons url={pageUrl} text={`${heading} | どこいく`} />
      </div>

      <p className="text-sub font-body text-sm leading-relaxed mb-10">
        {pref.catchphrase}が魅力の{pref.name}
        {regionLabel && `は${regionLabel}地方に位置し`}
        {neighbors.length > 0 && (
          <>
            、
            {neighbors.map((n, i) => (
              <span key={n.middleClassCode}>
                {i > 0 && "・"}
                <Link
                  href={`/areas/${n.middleClassCode}${variant.pathSuffix}`}
                  className="underline hover:text-ink"
                >
                  {n.name}
                </Link>
              </span>
            ))}
            などが近隣にあります
          </>
        )}
        。「どこいく」は、行き先を決める前に日付から空室のある宿を探せるサービスです。
        このページでは{formatMonthDay(checkinDate)}〜{formatMonthDay(checkoutDate)}を例に、
        {center}の中心部から半径3km以内で空室のある宿を価格の安い順に表示しています。
        {introExtra && ` ${introExtra}`}
      </p>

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

      {neighbors.length > 0 && (
        <section className="mb-10">
          <h2 className="font-display font-bold text-ink text-base mb-3">
            {regionLabel}地方の他の都道府県
          </h2>
          <div className="flex flex-wrap gap-2">
            {neighbors.map((p) => (
              <Link
                key={p.middleClassCode}
                href={`/areas/${p.middleClassCode}${variant.pathSuffix}`}
                className="pill-button pill-button-inactive text-xs"
              >
                {p.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {pilotRelatedPrefectures.length > 0 && ownCheapest != null && (
        <section className="mb-10">
          <h2 className="font-display font-bold text-ink text-base mb-3">
            宿泊料金を比較する
          </h2>
          <div className="flex flex-col gap-2">
            {pilotRelatedPrefectures.map((target) => (
              <Link
                key={target.pref.middleClassCode}
                href={`/areas/${target.pref.middleClassCode}${variant.pathSuffix}`}
                className="text-sub font-body text-xs sm:text-sm underline hover:text-ink"
              >
                {pref.name}(最安¥{ownCheapest.toLocaleString()}〜)と{target.pref.name}
                (最安¥{target.cheapest.toLocaleString()}〜)の宿泊料金を比較する
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="font-display font-bold text-ink text-base mb-4">
          全都道府県から探す
        </h2>
        <div className="flex flex-col gap-4">
          {(Object.keys(REGION_LABELS) as RegionKey[]).map((key) => {
            const prefsInRegion = prefecturesInRegion(key).filter(
              (p) => p.middleClassCode !== pref.middleClassCode
            );
            if (prefsInRegion.length === 0) return null;
            return (
              <div key={key}>
                <p className="text-sub text-xs font-mono tracking-wideLabel uppercase mb-2">
                  {REGION_LABELS[key]}
                </p>
                <div className="flex flex-wrap gap-2">
                  {prefsInRegion.map((p) => (
                    <Link
                      key={p.middleClassCode}
                      href={`/areas/${p.middleClassCode}${variant.pathSuffix}`}
                      className="pill-button pill-button-inactive text-xs"
                    >
                      {p.name}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
