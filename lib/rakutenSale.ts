/**
 * 楽天トラベルの開催中セールの案内(2026-12-04追加)。
 * 期間は楽天の公式ページ(https://travel.rakuten.co.jp/special/supersale/)で
 * 確認した値だけを書く。割引率やクーポン内容は条件が多いのでサイトには書かない。
 * 次のセールを載せるときは、公式ページを確認してからこの定数を書き換える。
 * endsAtを過ぎると表示は自動で消える。
 */
export const RAKUTEN_SALE = {
  id: "supersale-202612",
  name: "楽天トラベル スーパーSALE",
  endsAt: "2026-12-28T09:59:00+09:00",
  endsLabel: "12月28日(月)9:59",
  url: "https://travel.rakuten.co.jp/special/supersale/",
};

/**
 * 楽天トラベルの任意のページを楽天アフィリエイトのディープリンクにする。
 * 空室検索APIが返すplanListUrlと同じ形式。IDが未設定の環境では元のURLを返す。
 */
export function buildRakutenAffiliateUrl(targetUrl: string): string {
  const affiliateId = process.env.RAKUTEN_AFFILIATE_ID;
  if (!affiliateId) return targetUrl;
  return `https://hb.afl.rakuten.co.jp/hgc/${affiliateId}/?pc=${encodeURIComponent(targetUrl)}`;
}
