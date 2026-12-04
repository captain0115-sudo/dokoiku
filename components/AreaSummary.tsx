import type { HotelResult } from "@/lib/rakuten";
import { formatJstDateTime } from "@/lib/dates";

/**
 * 一覧の上に出す「この日のまとめ」(県別ページと温泉地ページで共通)。
 * 検索結果やAIの回答に引用されやすいよう、条件ごとの最安値を文章で示す。
 */
export default function AreaSummary({
  title,
  hotels,
  totalCount,
  fetchedAt,
  priceNote,
}: {
  title: string;
  /** 安い順に並んだ取得結果 */
  hotels: HotelResult[];
  /** 条件に合う施設の総数。表示条件と一致しない場合は null */
  totalCount: number | null;
  fetchedAt: Date;
  /** 金額が何人分かの注記(1名以外の条件のページで指定) */
  priceNote?: string;
}) {
  const cheapest = hotels[0];
  if (!cheapest) return null;
  // 取得結果は安い順なので、最初に見つかるものがその条件の最安
  const cheapestOpen = hotels.find((h) => !h.sharedOrRestricted);
  const cheapestRated = hotels.find(
    (h) =>
      !h.sharedOrRestricted && h.reviewAverage != null && h.reviewAverage >= 4
  );

  return (
    <section className="rounded-2xl border border-line bg-accentSoft p-4 mb-4">
      <h2 className="font-display font-bold text-ink text-sm mb-2">{title}</h2>
      <ul className="text-ink font-body text-sm leading-relaxed space-y-1">
        <li>
          最安: <strong>¥{cheapest.hotelMinCharge.toLocaleString()}〜</strong>
          ({cheapest.hotelName}
          {cheapest.sharedOrRestricted && cheapest.roomName
            ? `・${cheapest.roomName}`
            : ""}
          )
        </li>
        {cheapestOpen && cheapestOpen.hotelNo !== cheapest.hotelNo && (
          <li>
            ドミトリー・カプセル・性別限定を除く最安:{" "}
            <strong>¥{cheapestOpen.hotelMinCharge.toLocaleString()}〜</strong>
            ({cheapestOpen.hotelName})
          </li>
        )}
        {cheapestRated && cheapestRated.hotelNo !== cheapestOpen?.hotelNo && (
          <li>
            上記を除き、評価4.0以上で最安:{" "}
            <strong>¥{cheapestRated.hotelMinCharge.toLocaleString()}〜</strong>
            ({cheapestRated.hotelName}・評価{cheapestRated.reviewAverage!.toFixed(1)})
          </li>
        )}
        {totalCount != null && totalCount > 0 && (
          <li>楽天トラベルで条件に合う空室がある施設: {totalCount.toLocaleString()}件</li>
        )}
      </ul>
      <p className="text-sub text-[10px] font-mono mt-2">
        {priceNote ? `金額は${priceNote}。` : ""}
        {formatJstDateTime(fetchedAt)}時点の楽天トラベルの情報。料金と空室は予約ページで確認してください。
      </p>
    </section>
  );
}
