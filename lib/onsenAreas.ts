/**
 * 温泉地ページ(/onsen/[slug])のマスタデータ(2026-12-04追加)。
 * 県別ページは県庁所在地の周辺しか調べないため、離れた温泉地は別に持つ。
 *
 * lat/lng は、その町名が住所に含まれる施設の座標(楽天トラベル空室検索APIの
 * 応答、世界測地系)の中央値。町名から引いた住所代表点は温泉街から1〜2km
 * ずれることがあったため使っていない。
 * agodaCityId はアゴダの検索結果画面の都市名を確認した実値。温泉地単位の
 * 都市IDがない場合は、所在する市のIDを使い、agodaCityName に市名を入れる。
 */
export type OnsenArea = {
  slug: string;
  name: string;
  /** 所在する都道府県(lib/prefectures.ts の middleClassCode) */
  prefCode: string;
  lat: number;
  lng: number;
  /** 中心からの検索半径(km)。APIの上限は3 */
  radiusKm: number;
  agodaCityId: number;
  agodaCityName: string;
  /**
   * 観光情報の参照先(2026-12-04に公式サイトを開いて確認)。トップページに張る。
   * 下呂はリンク時の一報を求めているため、2026-12-04にメールで連絡してから掲載した。
   * 熱海はリンクを断る場合があるため依頼し(2026-12-04)、12/5に了承の返信を受けて掲載した。
   * 草津・鬼怒川は運営元を確認できていないため載せない。
   */
  official?: { name: string; url: string };
};

export const ONSEN_AREAS: OnsenArea[] = [
  { slug: "noboribetsu", name: "登別温泉", prefCode: "hokkaido", lat: 42.4935, lng: 141.1435, radiusKm: 3, agodaCityId: 21332, agodaCityName: "登別", official: { name: "登別国際観光コンベンション協会", url: "https://noboribetsu-spa.jp/" } },
  { slug: "kusatsu", name: "草津温泉", prefCode: "gunma", lat: 36.6229, lng: 138.598, radiusKm: 3, agodaCityId: 23034, agodaCityName: "草津" },
  { slug: "ikaho", name: "伊香保温泉", prefCode: "gunma", lat: 36.4977, lng: 138.9198, radiusKm: 3, agodaCityId: 106628, agodaCityName: "渋川", official: { name: "渋川伊香保温泉観光協会", url: "https://www.ikaho-kankou.com/" } },
  { slug: "kinugawa", name: "鬼怒川温泉", prefCode: "tochigi", lat: 36.8241, lng: 139.718, radiusKm: 3, agodaCityId: 108443, agodaCityName: "日光" },
  { slug: "hakone-yumoto", name: "箱根湯本温泉", prefCode: "kanagawa", lat: 35.2314, lng: 139.1012, radiusKm: 3, agodaCityId: 79849, agodaCityName: "箱根", official: { name: "箱根町観光協会", url: "https://www.hakone.or.jp/" } },
  { slug: "atami", name: "熱海温泉", prefCode: "shizuoka", lat: 35.0999, lng: 139.0757, radiusKm: 3, agodaCityId: 108332, agodaCityName: "熱海", official: { name: "熱海市観光協会「あたみニュース」", url: "https://www.ataminews.gr.jp/" } },
  { slug: "gero", name: "下呂温泉", prefCode: "gifu", lat: 35.8072, lng: 137.2401, radiusKm: 3, agodaCityId: 106573, agodaCityName: "下呂", official: { name: "下呂温泉観光協会", url: "https://www.gero-spa.com/" } },
  { slug: "kinosaki", name: "城崎温泉", prefCode: "hyogo", lat: 35.6268, lng: 134.8129, radiusKm: 3, agodaCityId: 106977, agodaCityName: "豊岡", official: { name: "城崎温泉観光協会", url: "https://kinosaki-spa.gr.jp/" } },
  { slug: "arima", name: "有馬温泉", prefCode: "hyogo", lat: 34.7964, lng: 135.2484, radiusKm: 3, agodaCityId: 5235, agodaCityName: "神戸", official: { name: "有馬温泉観光協会", url: "https://www.arima-onsen.com/" } },
  { slug: "shirahama", name: "南紀白浜温泉", prefCode: "wakayama", lat: 33.6824, lng: 135.3458, radiusKm: 3, agodaCityId: 254308, agodaCityName: "白浜", official: { name: "南紀白浜観光協会", url: "https://www.nankishirahama.jp/" } },
  // 道後は松山市中心部に近いため、半径を絞って温泉街の周辺だけにする
  { slug: "dogo", name: "道後温泉", prefCode: "ehime", lat: 33.8517, lng: 132.7867, radiusKm: 1.2, agodaCityId: 18809, agodaCityName: "松山", official: { name: "道後温泉の公衆浴場(指定管理者の公式サイト)", url: "https://dogo.jp/" } },
  { slug: "yufuin", name: "由布院温泉", prefCode: "oita", lat: 33.2668, lng: 131.3647, radiusKm: 3, agodaCityId: 106058, agodaCityName: "由布", official: { name: "由布市まちづくり観光局", url: "https://yufuin.gr.jp/" } },
  // 別府は編集部(堀口様)より12/11に、正式名称「別府市公式観光情報Webサイト『別府たび』」への修正依頼を受け対応(2026-12-12)
  { slug: "beppu", name: "別府温泉", prefCode: "oita", lat: 33.28, lng: 131.5054, radiusKm: 3, agodaCityId: 144, agodaCityName: "別府", official: { name: "別府市公式観光情報Webサイト『別府たび』", url: "https://beppu-tourism.com/" } },
];

export function findOnsenArea(slug: string): OnsenArea | undefined {
  return ONSEN_AREAS.find((a) => a.slug === slug);
}

export function onsenAreasInPrefecture(prefCode: string): OnsenArea[] {
  return ONSEN_AREAS.filter((a) => a.prefCode === prefCode);
}
