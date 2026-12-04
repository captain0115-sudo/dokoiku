import { NextRequest, NextResponse } from "next/server";
import { findPrefecture } from "@/lib/prefectures";
import { searchVacantHotelsByArea, type HotelResult } from "@/lib/rakuten";
import { resolvePastDateRange } from "@/lib/dates";
import { findFeature } from "@/lib/features";

// 季節特集で、サーバー側の取得が失敗したエリアの再取得用エンドポイント。
// 特集本体と同じ日付・同じ「過去日付なら今日にスライド」ロジックを使う。
export async function GET(req: NextRequest) {
  const feature = findFeature(req.nextUrl.searchParams.get("feature") ?? "");
  const code = req.nextUrl.searchParams.get("area");
  if (!feature || !code || !feature.codes.includes(code)) {
    return NextResponse.json({ error: "invalid area" }, { status: 400 });
  }
  const pref = findPrefecture(code);
  if (!pref) {
    return NextResponse.json({ error: "invalid area" }, { status: 400 });
  }

  try {
    const { checkinDate, checkoutDate } = resolvePastDateRange(
      feature.checkinDate,
      feature.checkoutDate
    );
    const hotels = await searchVacantHotelsByArea({
      checkinDate,
      checkoutDate,
      areaLat: pref.lat,
      areaLng: pref.lng,
      homeLat: pref.lat,
      homeLng: pref.lng,
      guests: { adults: 1 },
    });
    const sorted: HotelResult[] = [...hotels]
      .sort((a, b) => a.hotelMinCharge - b.hotelMinCharge)
      .slice(0, 4);
    return NextResponse.json({ hotels: sorted });
  } catch {
    return NextResponse.json({ error: "取得に失敗しました" }, { status: 502 });
  }
}
