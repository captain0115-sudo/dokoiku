import type { ReactNode } from "react";
import HotelCard from "@/components/HotelCard";
import type { HotelResult } from "@/lib/rakuten";

/** 一覧の途中にアゴダの比較リンクを挟む位置(何件目の後か) */
const AGODA_INLINE_AFTER = 5;

/**
 * ホテル一覧(県別ページと温泉地ページで共通)。
 * アゴダの比較リンクを一覧の上・途中・下に置く。
 */
export default function AreaHotelList({
  heading,
  hotels,
  nights,
  distanceLabel,
  areaLabel,
  priceNote,
  agodaLinkFor,
}: {
  heading: string;
  hotels: HotelResult[];
  nights: number;
  distanceLabel: string;
  areaLabel: string;
  priceNote?: string;
  agodaLinkFor: (position: "top" | "inline" | "bottom") => ReactNode;
}) {
  const renderCard = (hotel: HotelResult) => (
    <HotelCard
      key={hotel.hotelNo}
      hotel={hotel}
      nights={nights}
      distanceLabel={distanceLabel}
      areaLabel={areaLabel}
      priceNote={priceNote}
    />
  );

  return (
    <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm mb-6">
      <div className="px-5 py-4 border-b border-line">
        <h2 className="font-display font-bold text-ink text-base">{heading}</h2>
      </div>
      {agodaLinkFor("top")}
      <div className="px-3 divide-y divide-line">
        {hotels.slice(0, AGODA_INLINE_AFTER).map(renderCard)}
      </div>
      {hotels.length > AGODA_INLINE_AFTER && (
        <>
          {agodaLinkFor("inline")}
          <div className="px-3 divide-y divide-line">
            {hotels.slice(AGODA_INLINE_AFTER).map(renderCard)}
          </div>
        </>
      )}
      {agodaLinkFor("bottom")}
    </div>
  );
}
