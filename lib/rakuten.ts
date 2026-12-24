import { encodeLink } from "./affiliateLink";
import { haversineDistanceKm } from "./distance";

const RAKUTEN_ENDPOINT =
  "https://openapi.rakuten.co.jp/engine/api/Travel/VacantHotelSearch/20170426";
// ご利用中の楽天ウェブサービスのバージョンに応じて末尾の日付を最新のものに更新してください。
// 例: 2026年7月時点の最新バージョンは Rakuten Developers の
// 「楽天トラベル空室検索API」ページで確認できます。

export type HotelResult = {
  hotelNo: number;
  hotelName: string;
  hotelMinCharge: number;
  latitude: number;
  longitude: number;
  hotelImageUrl: string;
  /** 日程・人数を反映したプラン一覧URLを変換したもの(理由は lib/affiliateLink.ts) */
  encodedPlanUrl: string;
  reviewAverage: number | null;
  reviewCount: number | null;
  distanceKm: number;
  areaName?: string; // どのエリア(都道府県)の検索で見つかったか。route側で付与
  /** 表示価格のプランの部屋名(取得できた場合) */
  roomName?: string;
  /** ドミトリー・カプセル・性別や学生の限定など、泊まれる人や形態が限られる部屋 */
  sharedOrRestricted?: boolean;
};

// 2026-12-04: 安い順に取得すると上位がドミトリー・カプセル・性別限定の部屋になることが
// 多いため、判別して「それらを除く最安」を併記する。部屋名・プラン名からの推定。
const SHARED_OR_RESTRICTED_PATTERN =
  /ドミトリ|相部屋|カプセル|キャビン|capsule|cabin|dorm|ベッド.{0,3}1台|[0-9０-９]+人部屋|リクライニング|女性専用|男性専用|女性限定|男性限定|学生/i;

/**
 * 宿泊人数の内訳。
 * 楽天APIは子供を「小学生高学年/低学年」、幼児を「食事・布団の有無」で
 * 細かく分けているが、MVPでは代表的なパターンに簡略化している。
 * - children: 小学生の人数(高学年/低学年の区別はせず lowClassNum として送る)
 * - infants: 幼児の人数(添い寝・布団ありの一般的なケースとして infantWithBNum で送る)
 */
export type GuestCounts = {
  adults: number;
  children?: number;
  infants?: number;
  rooms?: number;
};

/** 追加の絞り込み条件 */
export type SearchFilters = {
  onsen?: boolean; // 温泉宿のみ
  nonSmoking?: boolean; // 禁煙ルームのみ
  maxCharge?: number; // 上限予算(円)
};

export type SearchParams = {
  checkinDate: string; // YYYY-MM-DD
  checkoutDate: string; // YYYY-MM-DD
  latitude: number;
  longitude: number;
  searchRadiusKm: number; // 0.1〜3.0 の範囲に丸められる
  guests?: GuestCounts;
  filters?: SearchFilters;
};

/**
 * 楽天トラベル空室検索APIを呼び出し、
 * 自宅座標からの距離(km)を付与して返す。
 * 駅・ランドマークなど、ごく近距離(3km以内)の検索に向いている。
 */
export async function searchVacantHotels(
  params: SearchParams
): Promise<HotelResult[]> {
  // APIの検索半径は 0.1〜3.0(km)、小数点以下1桁までの範囲
  const radius = clampSearchRadius(params.searchRadiusKm);

  const result = await requestVacantHotels(
    {
      latitude: String(params.latitude),
      longitude: String(params.longitude),
      searchRadius: String(radius),
      datumType: "1", // 世界測地系
    },
    params.checkinDate,
    params.checkoutDate,
    params.guests,
    params.filters,
    params.latitude,
    params.longitude
  );
  return result.hotels;
}

export type AreaSearchParams = {
  checkinDate: string;
  checkoutDate: string;
  areaLat: number; // 検索の中心地点(都道府県庁所在地など)
  areaLng: number;
  homeLat: number; // 距離表示用の自宅座標
  homeLng: number;
  guests?: GuestCounts;
  filters?: SearchFilters;
  /** 料金の並び順。省略時は安い順 */
  order?: PriceOrder;
  /** 検索半径(km)。省略時はAPI上限の3.0 */
  searchRadiusKm?: number;
};

export type PriceOrder = "asc" | "desc";

/** 検索結果と、条件に合う空室がある施設の総数(取得件数の上限30件を超える分も含む) */
export type SearchResult = {
  hotels: HotelResult[];
  totalCount: number;
  /** 楽天から実際に取得した時刻(キャッシュされた応答なら取得当時のもの) */
  fetchedAt: Date;
};

/**
 * 都道府県の代表地点(県庁所在地など)を中心に、緯度経度検索を行う。
 * 楽天のエリアコード検索(largeClassCode/middleClassCode)は
 * smallClassCode(市区町村レベル)まで必須のため単独では使えず、
 * 代わりに動作実績のある緯度経度検索(searchRadius)を都道府県ごとに
 * 繰り返すことで、広い移動範囲での検索を実現している。
 * 検索半径はAPI上限の3.0kmを使用(代表地点周辺のみのサンプリング検索)。
 */
export async function searchVacantHotelsByArea(
  params: AreaSearchParams
): Promise<HotelResult[]> {
  return (await searchVacantHotelsByAreaWithTotal(params)).hotels;
}

export async function searchVacantHotelsByAreaWithTotal(
  params: AreaSearchParams
): Promise<SearchResult> {
  return requestVacantHotels(
    {
      latitude: String(params.areaLat),
      longitude: String(params.areaLng),
      searchRadius: String(clampSearchRadius(params.searchRadiusKm ?? 3)),
      datumType: "1",
    },
    params.checkinDate,
    params.checkoutDate,
    params.guests,
    params.filters,
    params.homeLat,
    params.homeLng,
    params.order
  );
}

async function requestVacantHotels(
  areaOrLocationParams: Record<string, string>,
  checkinDate: string,
  checkoutDate: string,
  guests: GuestCounts | undefined,
  filters: SearchFilters | undefined,
  homeLat: number,
  homeLng: number,
  order: PriceOrder = "asc"
): Promise<SearchResult> {
  const applicationId = process.env.RAKUTEN_APPLICATION_ID;
  const accessKey = process.env.RAKUTEN_ACCESS_KEY;
  const affiliateId = process.env.RAKUTEN_AFFILIATE_ID;

  if (!applicationId) {
    throw new Error("RAKUTEN_APPLICATION_ID is not set");
  }
  if (!accessKey) {
    throw new Error("RAKUTEN_ACCESS_KEY is not set");
  }

  const adultNum = guests?.adults ?? 1;
  const childNum = guests?.children ?? 0;
  const infantNum = guests?.infants ?? 0;
  const roomNum = guests?.rooms ?? 1;

  const query = new URLSearchParams({
    applicationId,
    accessKey,
    format: "json",
    checkinDate,
    checkoutDate,
    adultNum: String(adultNum),
    lowClassNum: String(childNum), // 子供(小学生)。MVPでは学年区分をせず1本化
    infantWithBNum: String(infantNum), // 幼児(布団のみ)。MVPでの代表的な扱い
    roomNum: String(roomNum),
    hits: "30",
    // 2026-12-04: 並び順を指定しないと楽天の標準順の30件しか取れず、その中で
    // 安い順に並べ替えても本当の最安値にならなかった(大阪市周辺の実測で
    // 全314件中の最安¥3,400に対し、表示される最安は¥9,200)。
    sort: order === "desc" ? "-roomCharge" : "+roomCharge",
    ...areaOrLocationParams,
  });

  if (affiliateId) {
    query.set("affiliateId", affiliateId);
  }

  const squeezeConditions: string[] = [];
  if (filters?.onsen) squeezeConditions.push("onsen");
  if (filters?.nonSmoking) squeezeConditions.push("kinen");
  if (squeezeConditions.length > 0) {
    query.set("squeezeCondition", squeezeConditions.join(","));
  }
  if (filters?.maxCharge) {
    query.set("maxCharge", String(filters.maxCharge));
  }

  const requestUrl = `${RAKUTEN_ENDPOINT}?${query.toString()}`;
  const requestHeaders = {
    accessKey, // ヘッダーでの指定も可能なため、念のため両方に付与
    // 楽天ウェブサービスの「許可されたWebサイト」に登録したドメインと
    // 一致させる必要があります。ローカル開発中は登録ドメインと異なるため、
    // 403エラーになる場合があります(その場合は本番ドメインでの動作確認、
    // またはローカル開発用ドメインの追加登録をご検討ください)。
    // 2026-07-30 時点の動作確認により、楽天ウェブサービス側で実際に
    // 「許可されたWebサイト」として登録・機能しているのは
    // https://dokoiku.com であることが判明した(https://www.dokoiku.tokyo /
    // https://dokoiku.tokyo はいずれも403 HTTP_REFERRER_NOT_ALLOWED)。
    // 実ドメインと不一致だが、登録変更には人間の確認・作業(楽天側の設定変更)が
    // 必要なため、動作を壊さないようフォールバック値は変更していない。
    // 詳細はユーザーへの報告を参照。
    Origin: process.env.RAKUTEN_ORIGIN ?? "https://dokoiku.com",
    Referer: process.env.RAKUTEN_ORIGIN ?? "https://dokoiku.com",
  };

  // 楽天API呼び出しは単発だとタイムアウト・一時的な5xxで失敗しやすいため、
  // 1回だけ短い間隔をおいて再試行する(2026-08-13、広告経由の流入増を見込んだ改善。
  // 神奈川・沖縄など特集ページの一部エリアが取得失敗する事象が過去に発生していた)。
  // 403等クライアントエラー(設定不備)はリトライしても無駄なため即座に投げる。
  const { data, fetchedAt } = await fetchWithRetry(requestUrl, requestHeaders);

  if (!data.hotels) {
    return { hotels: [], totalCount: 0, fetchedAt };
  }

  // 「お誕生日プラン」「70歳以上+今年の干支+当日誕生日」等、極めて限定的な条件
  // (当日が誕生日である等、ほぼ誰も実際には満たせない条件)を満たした場合のみ
  // 適用される記念日・条件付きプランが、楽天API上はhotelMinCharge・dailyChargeの
  // 両方に「通常予約できる最安値」として紛れ込むことが判明した(2026-10-03、
  // どこいくInstagram投稿の下調べ中に沖縄県の格安ホテルページで¥1・¥500という
  // 不自然な表示を発見して調査。roomName/planNameに「誕生日」等の条件が明記されて
  // おり、実際にほぼ誰も予約できない金額だった)。実データ原則はAPIが返した数値を
  // 改変しない、という意味であり、一般の訪問者が実際に予約できない金額を
  // 「最安値」として表示し続けることは優良誤認のリスクがあるため、この種の
  // 条件付きプランしか価格情報が無いホテルは結果から除外する。
  const CONDITIONAL_PLAN_PATTERN =
    /誕生日|記念日|該当すれば|要証明|要身分証/;

  // 2026-10-08発見: 一戸建て・貸別荘タイプの宿泊施設で、代表プランが
  // 「【3名様以上プラン】」等、検索した人数では本来利用できない最低人数条件つき
  // プランになっているケースがあった(岐阜県`/newyear2027`で評価なしの宿が
  // 大人1名検索にもかかわらず¥99,760〜と表示されていた実例。実体は一戸建て全体の
  // 3名以上向け料金で、1名では予約できない)。誕生日プラン等と同じ「検索条件では
  // 実際には成立しないプランが代表値として紛れ込む」系統の問題だが、こちらは
  // 人数を満たせば正当に予約できるプランのため、一律除外ではなく実際の検索人数が
  // 最低人数未満の場合のみ除外する(人数の多い検索では正しく表示されるべきため)。
  const MIN_GUESTS_PATTERN = /(\d+)\s*名様?以上/;

  const results: HotelResult[] = data.hotels
    .map((h: any) => {
      const basic = h.hotel[0].hotelBasicInfo;
      // basic.hotelMinChargeは楽天の仕様上「1部屋1泊あたりの最安値の目安」であり、
      // 検索条件のadultNum(人数)に対応した金額とは限らない(実際に検証したところ、
      // 指定人数では成立しない安いプランの金額が混ざり、実際の1名利用料金より
      // 大幅に低く表示されるケースが確認された)。h.hotel[1].roomInfoには
      // 検索条件(人数・日程)に一致する実際のプランの日別料金(dailyCharge)が
      // 含まれているため、取得できる場合はそちらを優先して使う(2026-08-13対応)。
      const roomInfoEntries: any[] = h.hotel[1]?.roomInfo ?? [];
      const dailyChargeEntry = roomInfoEntries.find((e) => e.dailyCharge);
      const roomBasicEntry = roomInfoEntries.find((e) => e.roomBasicInfo);
      const roomLabel = [
        roomBasicEntry?.roomBasicInfo?.roomName,
        roomBasicEntry?.roomBasicInfo?.planName,
      ]
        .filter(Boolean)
        .join(" ");
      if (CONDITIONAL_PLAN_PATTERN.test(roomLabel)) {
        return null;
      }
      const minGuestsMatch = roomLabel.match(MIN_GUESTS_PATTERN);
      if (minGuestsMatch) {
        const requiredGuests = Number(minGuestsMatch[1]);
        // 幼児(infants)は添い寝等で人数条件に含まれないことが多いため、
        // 大人+子供(小学生)のみを実際の利用人数として比較する。
        const searchedGuests = (guests?.adults ?? 1) + (guests?.children ?? 0);
        if (searchedGuests < requiredGuests) {
          return null;
        }
      }
      const accurateCharge = dailyChargeEntry?.dailyCharge?.total;
      return {
        hotelNo: basic.hotelNo,
        hotelName: basic.hotelName,
        hotelMinCharge: accurateCharge ?? basic.hotelMinCharge,
        latitude: basic.latitude,
        longitude: basic.longitude,
        hotelImageUrl: basic.hotelImageUrl,
        encodedPlanUrl: encodeLink(
          buildPlanUrl(
            basic.planListUrl || basic.hotelInformationUrl,
            checkinDate,
            checkoutDate,
            guests
          )
        ),
        reviewAverage: basic.reviewAverage,
        reviewCount: basic.reviewCount ?? null,
        roomName: roomBasicEntry?.roomBasicInfo?.roomName || undefined,
        sharedOrRestricted: SHARED_OR_RESTRICTED_PATTERN.test(
          `${roomLabel} ${basic.hotelName}`
        ),
        distanceKm: haversineDistanceKm(
          homeLat,
          homeLng,
          basic.latitude,
          basic.longitude
        ),
      };
    })
    .filter((r: HotelResult | null): r is HotelResult => r !== null);

  return {
    hotels: results,
    totalCount: Number(data.pagingInfo?.recordCount ?? results.length),
    fetchedAt,
  };
}

/**
 * 楽天APIへのfetchを実行し、5xxやネットワークエラーの場合のみ1回だけ再試行する。
 * 401/403/429等のクライアントエラーは設定・レート制限の問題でリトライしても
 * 解決しないため即座にthrowする。
 */
async function fetchWithRetry(
  url: string,
  headers: Record<string, string>,
  retriesLeft = 2,
  rateLimitRetriesLeft = 3
): Promise<{ data: any; fetchedAt: Date }> {
  let res: Response;
  try {
    res = await fetch(url, { headers });
  } catch (err) {
    if (retriesLeft > 0) {
      await sleep(300);
      return fetchWithRetry(url, headers, retriesLeft - 1, rateLimitRetriesLeft);
    }
    throw err;
  }

  if (!res.ok) {
    const body = await res.text();
    // 429(レート制限)は複数エリアを同時取得するページ(お盆特集等)や、地方単位で
    // 8件を同時実行する通常検索(実際に2026-09-08夜の実利用ログで複数県が同時に
    // 429で失敗するのを確認)で頻発する。5xx/ネットワークエラー用のretriesLeftとは
    // 別カウンタ(rateLimitRetriesLeft)を用意し、待機時間を試行ごとに伸ばす
    // (1.5s→3s→4.5s)ことで、同時実行中の他エリアの再試行と重ならず楽天側の
    // レート制限が解除されるまでの猶予を確保する(2026-09-08対応)。
    if (res.status === 429 && rateLimitRetriesLeft > 0) {
      const attempt = 4 - rateLimitRetriesLeft; // 1, 2, 3
      await sleep(1500 * attempt);
      return fetchWithRetry(url, headers, retriesLeft, rateLimitRetriesLeft - 1);
    }
    if (res.status >= 500 && retriesLeft > 0) {
      await sleep(300);
      return fetchWithRetry(url, headers, retriesLeft - 1, rateLimitRetriesLeft);
    }
    // 【2026-08-26修正】squeezeCondition(温泉宿のみ等)で絞り込んだ際、該当施設が
    // そのエリアに1件も無い場合、楽天トラベルAPIはエラーではなく404
    // {"error":"not_found","error_description":"Data Not Found"}を返す仕様と判明
    // (Xユーザーからの実際の不具合報告を受けて実地検証、東北地方+温泉宿のみで複数回
    // 再現。失敗する県は毎回異なり、「単にその条件に合う宿が無かっただけ」という
    // 挙動と一致する)。これを他の本物のエラー(401/403/5xx等)と同じ扱いで例外に
    // していたため、生のJSONエラーがそのままユーザー向けUIに表示されてしまっていた。
    // 「0件」として扱い、hotelsキー無しのオブジェクトを返す(searchVacantHotelsByArea
    // 側の`if (!data.hotels) return [];`によって正常に空配列として処理される)。
    let errorCode: string | undefined;
    try {
      errorCode = JSON.parse(body)?.error;
    } catch {
      // JSONで無ければそのまま下のthrowに進む
    }
    if (res.status === 404 && errorCode === "not_found") {
      return { data: {}, fetchedAt: responseDate(res) };
    }
    throw new Error(`Rakuten API error (${res.status}): ${body}`);
  }

  return { data: await res.json(), fetchedAt: responseDate(res) };
}

/** 応答のDateヘッダー。キャッシュから返る応答は取得当時の値が残る */
function responseDate(res: Response): Date {
  const parsed = Date.parse(res.headers.get("date") ?? "");
  return Number.isNaN(parsed) ? new Date() : new Date(parsed);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clampSearchRadius(km: number): number {
  // 現行APIの許容範囲: 0.1〜3.0km、小数点以下1桁まで
  const clamped = Math.min(Math.max(km, 0.1), 3.0);
  return Math.round(clamped * 10) / 10;
}

/**
 * 楽天トラベルのプラン一覧ページURLに、チェックイン/チェックアウト日・人数の
 * クエリパラメータを付与する。
 *
 * planListUrl自体には検索条件が embed されていないことが確認できたため、
 * 楽天トラベルの検索フォームが解釈する以下のクエリパラメータを追加している
 * (f_nen/f_tuki/f_hi = 年/月/日、f_otona_su = 大人数、f_heya_su = 部屋数)。
 * 子供・幼児の内訳(f_s1/f_s2, f_y1〜y4)は公開ドキュメントがなく、
 * 観測されたURL例からの推測のため、ズレる可能性がある点はご了承ください。
 *
 * 【2026-08-25修正】planListUrlは`https://hb.afl.rakuten.co.jp/hgc/{affiliateId}/
 * ?pc={実際の遷移先URLをエンコードしたもの}`という楽天アフィリエイトのディープリンク
 * 形式になっている。実際にリンクを辿って検証したところ、hb.afl.rakuten.co.jpの
 * リダイレクタは`pc=`パラメータの中身しか転送せず、その外側にトップレベルの
 * クエリを追加しても遷移先には一切伝わらないことを確認した(以前の実装は
 * `new URL(baseUrl)`に対して直接f_nen1等を追加していたため、日付・人数が
 * 常に失われ、ユーザーは条件未指定の一般プラン一覧に着地していた)。
 * そのため、`pc=`が存在する場合はその中の実URLに対してパラメータを付与し、
 * 再エンコードして`pc=`に書き戻す。存在しない場合(直接のtravel.rakuten.co.jp
 * URL等)は従来通りbaseUrl自体に直接付与する。
 */
function buildPlanUrl(
  baseUrl: string,
  checkinDate: string,
  checkoutDate: string,
  guests: GuestCounts | undefined
): string {
  try {
    const outer = new URL(baseUrl);
    const pcValue = outer.searchParams.get("pc");
    const target = pcValue ? new URL(pcValue) : outer;

    const [y1, m1, d1] = checkinDate.split("-");
    const [y2, m2, d2] = checkoutDate.split("-");

    target.searchParams.set("f_nen1", y1);
    target.searchParams.set("f_tuki1", String(Number(m1)));
    target.searchParams.set("f_hi1", String(Number(d1)));
    target.searchParams.set("f_nen2", y2);
    target.searchParams.set("f_tuki2", String(Number(m2)));
    target.searchParams.set("f_hi2", String(Number(d2)));
    target.searchParams.set("f_otona_su", String(guests?.adults ?? 1));
    target.searchParams.set("f_heya_su", String(guests?.rooms ?? 1));
    // 子供(小学生)・幼児は推測ベースのため、0件のときは触らずデフォルトのまま
    if (guests?.children) {
      target.searchParams.set("f_s2", String(guests.children));
    }
    if (guests?.infants) {
      target.searchParams.set("f_y3", String(guests.infants));
    }

    if (pcValue) {
      outer.searchParams.set("pc", target.toString());
      return outer.toString();
    }
    return target.toString();
  } catch {
    // URLとして不正な場合は加工せずそのまま返す
    return baseUrl;
  }
}
