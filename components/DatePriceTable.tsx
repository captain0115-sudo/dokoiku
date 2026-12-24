import DatePriceLink from "@/components/DatePriceLink";
import type { HotelResult } from "@/lib/rakuten";
import { formatJstDateTime, formatMonthDay } from "@/lib/dates";

export type DatePrice =
  | {
      checkinDate: string;
      /** その日の最安の宿。空室が見つからなければ null */
      cheapest: HotelResult | null;
      fetchedAt: Date;
      failed?: undefined;
    }
  /** 取得に失敗した日。「空室なし」と区別して表示する */
  | { checkinDate: string; failed: true };

/**
 * 今後数日の「その日の最安値」を並べる表(2026-12-24追加)。
 * 温泉地ページの検索語は「有馬温泉 格安ホテル」のような安い宿探しがほとんどだが、
 * 料金が高くなりやすい土曜の1泊しか出していなかったため、日付で比べられるようにした。
 */
export default function DatePriceTable({
  areaName,
  dates,
  priceNote,
}: {
  areaName: string;
  dates: DatePrice[];
  priceNote: string;
}) {
  const loaded = dates.flatMap((d) => (d.failed ? [] : [d]));
  const prices = loaded.flatMap((d) => (d.cheapest ? [d.cheapest.hotelMinCharge] : []));
  // 1日分だけでは比べられないため出さない
  if (prices.length < 2) return null;
  const lowest = Math.min(...prices);
  const oldest = new Date(Math.min(...loaded.map((d) => d.fetchedAt.getTime())));

  return (
    <section className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm mb-6">
      <h2 className="font-display font-bold text-ink text-base px-5 py-4 border-b border-line">
        {areaName}の日付別の最安値
      </h2>
      <table className="w-full text-sm font-body text-ink">
        <thead className="text-sub text-xs">
          <tr>
            <th scope="col" className="text-left font-normal pl-5 pr-2 py-2">宿泊日</th>
            <th scope="col" className="text-right font-normal px-2 py-2">最安値</th>
            <th scope="col" className="text-left font-normal pl-2 pr-5 py-2">宿(楽天トラベルへ)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {dates.map((d) => {
            const { checkinDate } = d;
            const cheapest = d.failed ? null : d.cheapest;
            const isLowest = cheapest?.hotelMinCharge === lowest;
            return (
              <tr key={checkinDate} className={isLowest ? "bg-accentSoft" : undefined}>
                <th scope="row" className="text-left font-normal pl-5 pr-2 py-3 whitespace-nowrap">
                  {formatMonthDay(checkinDate)}
                </th>
                {cheapest ? (
                  <>
                    <td className="text-right px-2 py-3 whitespace-nowrap">
                      <span className="text-price font-mono font-semibold tabnum">
                        ¥{cheapest.hotelMinCharge.toLocaleString()}〜
                      </span>
                      {isLowest && (
                        <span className="block text-[10px] text-sub">この中で最安</span>
                      )}
                    </td>
                    <td className="pl-2 pr-5 py-3 break-words">
                      <DatePriceLink
                        encodedUrl={cheapest.encodedPlanUrl}
                        hotelName={cheapest.hotelName}
                        price={cheapest.hotelMinCharge}
                      />
                    </td>
                  </>
                ) : (
                  <td colSpan={2} className="px-2 pr-5 py-3 text-sub text-xs text-right">
                    {d.failed ? "取得できませんでした" : "条件に合う空室なし"}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-sub text-[10px] font-mono px-5 py-3 border-t border-line">
        金額は{priceNote}(1泊)。ドミトリー・カプセル・性別限定などの部屋を除く。
        {formatJstDateTime(oldest)}時点の楽天トラベルの情報。料金と空室は予約ページで確認してください。
      </p>
    </section>
  );
}
