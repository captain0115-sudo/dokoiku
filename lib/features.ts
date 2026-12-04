/**
 * 日付を固定した季節特集の定義(2026-12-04追加)。
 * 新しい特集はここに1件足し、app/<slug>/page.tsx を作る。
 * 検索は県庁所在地の周辺(半径3km)なので、本文で離れた観光地や温泉地に
 * 泊まれるとは書かないこと。
 */
export type Feature = {
  slug: string;
  title: string;
  checkinDate: string;
  checkoutDate: string;
  /** 本文で使う日程の説明 */
  periodLabel: string;
  /** meta descriptionで使う短い日程 */
  shortPeriod: string;
  codes: string[];
  /** 本文で使う県名の並び */
  areaNames: string;
};

export const FEATURES = {
  shunbun2027: {
    slug: "shunbun2027",
    title: "3月の3連休(3/20〜3/22)空室ホテル特集",
    checkinDate: "2027-03-20",
    checkoutDate: "2027-03-22",
    periodLabel: "2027年3月20日(土)〜3月22日(月・振替休日)、春分の日の3連休の2泊",
    shortPeriod: "2027年3月20日〜22日、春分の日の3連休の2泊",
    codes: ["kyoto", "ishikawa", "ehime", "nagasaki", "kagoshima", "miyagi"],
    areaNames: "京都・石川・愛媛・長崎・鹿児島・宮城",
  },
} satisfies Record<string, Feature>;

export function findFeature(slug: string): Feature | undefined {
  return (FEATURES as Record<string, Feature>)[slug];
}
