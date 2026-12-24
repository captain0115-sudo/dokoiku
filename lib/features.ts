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
  /**
   * 本文に追加する補足(任意)。特定の日程を断定しない一般的な季節の説明等に使う
   * (2026-12-11追加、営業戦略#6の卒業旅行の切り口向け)。
   */
  extraNote?: string;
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
  kenkoku2027: {
    slug: "kenkoku2027",
    title: "建国記念の日(2/11)空室ホテル特集",
    checkinDate: "2027-02-11",
    checkoutDate: "2027-02-12",
    // 建国記念の日は「国民の祝日に関する法律」で2月11日固定(年による移動なし)。
    // 2027年は木曜のため3連休にはならず、1泊の日程として扱う(2026-12-11追加)。
    periodLabel: "2027年2月11日(木・建国記念の日)の1泊",
    shortPeriod: "2027年2月11日、建国記念の日の1泊",
    codes: ["iwate", "ibaraki", "fukui", "nara", "okayama", "saga"],
    areaNames: "岩手・茨城・福井・奈良・岡山・佐賀",
    extraNote:
      "2月下旬は学校の卒業シーズンとも重なり、卒業旅行の計画を立て始める時期でもあります。ご自身の日程が決まったら、下の検索フォームで人数・日付を変えて空室を探してみてください。",
  },
  gw2027: {
    slug: "gw2027",
    title: "ゴールデンウィーク(5/1〜5/3)空室ホテル特集",
    checkinDate: "2027-05-01",
    checkoutDate: "2027-05-03",
    // 2027年は5/1(土)・5/2(日)と、5/3〜5/5の祝日で5連休になる(2026-12-24追加)。
    periodLabel:
      "2027年5月1日(土)〜5月3日(月・憲法記念日)、ゴールデンウィーク5連休の前半2泊",
    shortPeriod: "2027年5月1日〜3日、ゴールデンウィーク前半の2泊",
    codes: ["okinawa", "hokkaido", "nagano", "hiroshima", "fukuoka", "kanagawa"],
    areaNames: "沖縄・北海道・長野・広島・福岡・神奈川",
    extraNote:
      "ゴールデンウィークは人気の宿から埋まっていきます。日程や人数が違う場合は、下の検索フォームで日付を変えて空室を探してみてください。",
  },
} satisfies Record<string, Feature>;

export function findFeature(slug: string): Feature | undefined {
  return (FEATURES as Record<string, Feature>)[slug];
}
