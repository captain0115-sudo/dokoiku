import { NextRequest, NextResponse } from "next/server";
import { findPrefecture } from "@/lib/prefectures";
import { searchVacantHotelsByArea, type HotelResult } from "@/lib/rakuten";
import { resolvePastDateRange } from "@/lib/dates";

// /seijin2027 の各エリアで、サーバー側の取得が失敗した場合の再取得用エンドポイント。
// /seijin2027本体と同じテーマ日付・同じ「過去日付なら今日にスライド」ロジックを使う
// (片方だけ直しても、もう片方が過去日付のままだと同じ理由で全滅するため)。
const THEME_CHECKIN_DATE = "2027-01-09";
const THEME_CHECKOUT_DATE = "2027-01-11";
const ALLOWED_CODES = [
  "aomori",
  "yamagata",
  "gunma",
  "wakayama",
  "kagawa",
  "kumamoto",
];

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("area");
  if (!code || !ALLOWED_CODES.includes(code)) {
    return NextResponse.json({ error: "invalid area" }, { status: 400 });
  }
  const pref = findPrefecture(code);
  if (!pref) {
    return NextResponse.json({ error: "invalid area" }, { status: 400 });
  }

  try {
    const { checkinDate, checkoutDate } = resolvePastDateRange(
      THEME_CHECKIN_DATE,
      THEME_CHECKOUT_DATE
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
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "取得に失敗しました" },
      { status: 502 }
    );
  }
}
