import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import HotelCard from "@/components/HotelCard";
import FeatureAreaRetry from "@/components/FeatureAreaRetry";
import ShareButtons from "@/components/ShareButtons";
import AgodaCompareLink from "@/components/AgodaCompareLink";
import SaleNotice from "@/components/SaleNotice";
import TravelExtras from "@/components/TravelExtras";
import { findPrefecture, type Prefecture } from "@/lib/prefectures";
import { searchVacantHotelsByArea, type HotelResult } from "@/lib/rakuten";
import { runWithConcurrencyLimit } from "@/lib/concurrency";
import {
  nightsBetween,
  resolvePastDateRange,
  formatJstDateTime,
} from "@/lib/dates";
import type { Feature } from "@/lib/features";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.dokoiku.tokyo";

export function buildFeatureMetadata(feature: Feature): Metadata {
  const title = `${feature.title} | どこいく`;
  const description = `${feature.shortPeriod}。${feature.areaNames}の県庁所在地周辺で今空いているホテルを価格順にまとめました。日付から探すホテル検索「どこいく」。`;
  return {
    title,
    description,
    alternates: { canonical: `/${feature.slug}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

type AreaSection = {
  pref: Prefecture;
  hotels: HotelResult[];
  fetchFailed: boolean;
};

export default async function FeaturePage({ feature }: { feature: Feature }) {
  const { checkinDate, checkoutDate } = resolvePastDateRange(
    feature.checkinDate,
    feature.checkoutDate
  );

  const prefectures = feature.codes
    .map((code) => findPrefecture(code))
    .filter((p): p is Prefecture => p !== undefined);

  const settled = await runWithConcurrencyLimit(
    prefectures.map(
      (pref) => () =>
        searchVacantHotelsByArea({
          checkinDate,
          checkoutDate,
          areaLat: pref.lat,
          areaLng: pref.lng,
          homeLat: pref.lat,
          homeLng: pref.lng,
          guests: { adults: 1 },
        })
    ),
    // 同時取得は楽天API側の429(レート制限)を誘発しやすいため完全逐次にする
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

  const fetchedAt = new Date();
  const nights = nightsBetween(checkinDate, checkoutDate);
  const pageUrl = `${siteUrl}/${feature.slug}`;
  const allListedHotels = sections.flatMap((s) => s.hotels);

  const faqItems = [
    {
      q: "どの範囲の宿が表示されますか?",
      a: "各県の県庁所在地の中心部から半径3km以内で、空室のある施設です。県全体ではないため、離れた観光地や温泉地の宿は含まれません。",
    },
    {
      q: "表示されている料金は何人分ですか?",
      a: "大人1名の料金です。人数を変える場合は、トップページの検索か、各宿の予約ページ(楽天トラベル)で確認してください。",
    },
    {
      q: "料金や空室はこのまま変わりませんか?",
      a: "変わります。このページは取得した時点の情報です。最新の料金と空室は、予約ページ(楽天トラベル)で確認してください。",
    },
  ];

  const jsonLdBlocks = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "どこいく", item: siteUrl },
        { "@type": "ListItem", position: 2, name: feature.title, item: pageUrl },
      ],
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
    // 実際に取得できた空室ホテルのみを構造化データ化する(架空の在庫を作らない)
    allListedHotels.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          numberOfItems: allListedHotels.length,
          itemListElement: allListedHotels.map((hotel, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: {
              "@type": "LodgingBusiness",
              name: hotel.hotelName,
              url: `${pageUrl}#hotel-${hotel.hotelNo}`,
              image: hotel.hotelImageUrl,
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

  return (
    <main className="max-w-3xl mx-auto px-4 py-14">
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

      <div className="mb-8">
        <Link href="/">
          <Logo />
        </Link>
      </div>

      <p className="font-mono text-sub text-xs tracking-wideLabel mb-2 uppercase">
        {checkinDate} 〜 {checkoutDate}({nights}泊)の例
      </p>
      <h1 className="font-display font-black text-3xl text-ink mb-3">
        {feature.title}
      </h1>
      <p className="text-sub font-body text-sm leading-relaxed mb-6">
        {feature.periodLabel}です。{feature.areaNames}
        の県庁所在地の周辺で、現在空室のあるホテルを価格の安い順にまとめました(大人1名、
        {formatJstDateTime(fetchedAt)}時点)。掲載しているのは実際に取得できた空室のみです。
        {checkinDate !== feature.checkinDate && (
          <>
            <br />
            ※{feature.checkinDate}は既に過去の日付のため、実際の検索条件は
            {checkinDate}〜{checkoutDate}に自動で切り替えています。
          </>
        )}
      </p>

      {feature.extraNote && (
        <p className="text-sub font-body text-sm leading-relaxed mb-6">
          {feature.extraNote}
        </p>
      )}

      <SaleNotice page={feature.slug} />

      <div className="mb-10 flex flex-wrap items-center gap-3">
        <Link
          href={`/?checkin=${checkinDate}&checkout=${checkoutDate}`}
          className="inline-block px-6 py-3 rounded-full bg-accent text-white font-display font-bold text-sm hover:brightness-110 transition"
        >
          この日程で自分の行き先を検索する
        </Link>
        <ShareButtons url={pageUrl} text={`${feature.title} | どこいく`} />
      </div>

      {sections.map(({ pref, hotels, fetchFailed }) => {
        const agodaLink = (
          <AgodaCompareLink
            search={{
              middleClassCode: pref.middleClassCode,
              checkinDate,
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
              <FeatureAreaRetry
                featureSlug={feature.slug}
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
                      areaLabel={pref.name}
                    />
                  ))}
                </div>
                {agodaLink}
              </div>
            )}

            {hotels.length === 0 && (
              <div className="mt-3 border border-line rounded-xl overflow-hidden">
                {agodaLink}
              </div>
            )}
          </section>
        );
      })}

      <TravelExtras page={feature.slug} />

      <section className="mb-10">
        <h2 className="font-display font-bold text-ink text-base mb-3">
          よくある質問
        </h2>
        <div className="flex flex-col gap-3">
          {faqItems.map((item) => (
            <details
              key={item.q}
              className="rounded-2xl border border-line bg-surface p-4"
            >
              <summary className="font-body font-semibold text-sm text-ink cursor-pointer">
                {item.q}
              </summary>
              <p className="text-sub text-xs font-body leading-relaxed mt-2">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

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
