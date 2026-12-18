import type { SearchFilters } from "./rakuten";
import { thisWeekendRange, tonightRange, type DateRange } from "./dates";
import { searchCenterName, type Prefecture } from "./prefectures";
import { onsenAreasInPrefecture } from "./onsenAreas";

/**
 * 都道府県ページのバリエーション定義。
 * ロングテールSEO対策として、通常の「週末の空室」に加えて
 * 「温泉宿限定」「今夜泊まれる宿(直前予約)」の切り口を用意し、
 * それぞれ別URL(/areas/[code]、/areas/[code]/onsen、/areas/[code]/tonight)で
 * インデックスさせる。
 */
export type AreaVariantKey = "weekend" | "onsen" | "tonight" | "budget";

export type AreaVariant = {
  key: AreaVariantKey;
  /** ベースURL(/areas/[code])に続けるパス。weekendは空文字 */
  pathSuffix: string;
  /** 「他の探し方」ナビに出す短いラベル */
  navLabel: string;
  /**
   * タイトル・説明文には、実際の検索範囲(代表地点の周辺)を必ず併記する。
   * 空室検索は半径3kmのため、都道府県全体を調べているように書かないこと(2026-12-04)。
   */
  buildTitle: (pref: Prefecture) => string;
  buildDescription: (pref: Prefecture) => string;
  buildHeading: (prefName: string) => string;
  /**
   * 空室一覧セクションの見出し(H2)。オンページSEO監査(2026-09-07)で判明した点:
   * H1(buildHeading)はバリエーションごとのキーワード(格安ホテル・温泉宿等)を含むが、
   * この見出しが従来「{都道府県}の空室(件数)」で全バリエーション共通になっており、
   * H2でのキーワード反復機会を逃していた。バリエーションごとに自然な形で言い換える。
   */
  buildResultsHeading: (pref: Prefecture, count: number) => string;
  /** 通常の紹介文に足す一文(このバリエーション特有の説明)。無ければ空文字 */
  buildIntroExtra: (pref: Prefecture) => string;
  dateRange: () => DateRange;
  /**
   * ページ下部に載せるFAQ(任意)。実際にサーチコンソールで確認した検索クエリの
   * 言い回しに沿った質問文にする(創作クエリを作らない)。未指定ならFAQセクション自体を出さない。
   * prefNameだけでなくPrefecture全体を渡す(2026-09-17、capital等の他フィールドも
   * 使えるようにするため)。
   */
  buildFaq?: (pref: Prefecture) => { q: string; a: string }[];
  filters?: SearchFilters;
  /**
   * 表示時に追加で適用する上限金額(円)。
   * 楽天APIのmaxChargeフィルタは「1部屋あたりの目安額」基準で判定されており、
   * 実際に表示する金額(人数条件に一致した実料金、2026-08-13対応)とは
   * 乖離することがある(実測で最大2倍程度)。「◯円以下」と明示するページでは
   * 実際に表示する金額の側でも再度絞り込み、誇大な表示を防ぐ。
   */
  maxDisplayCharge?: number;
  emptyMessage: string;
};

export const AREA_VARIANTS: Record<AreaVariantKey, AreaVariant> = {
  weekend: {
    key: "weekend",
    pathSuffix: "",
    navLabel: "週末の空室(通常)",
    // 2026-10-09: GSCの実クエリ(大阪府ページ)で「大阪 ホテル 空き 状況」(53表示・掲載順位8.9)・
    // 「空室状況」(35表示・8.9)・「大阪 ホテル 空き」(23表示・12.0)・「大阪ホテル空き状況」
    // (21表示・8.2)のように、1ページ目相当の好順位にもかかわらずクリック0件という
    // クエリが複数見つかった。H1(buildHeading)は既に「のホテル空室状況」だったが、
    // <title>タグは「空室ホテル一覧」という別表現で、検索結果の強調表示(太字)に
    // 乗れていなかった可能性が高い。tonightバリエーション(2026-09-09に同じ理由で
    // 「空室状況」をタイトル冒頭に入れて成功)と同じ修正をweekendにも適用する。
    //
    // 2026-12-19追記(営業戦略#5、空き状況・格安系クエリの改善): 10/9の修正後もGSC
    // (3ヶ月累計)で「空き」を含むクエリ群が表示回数1,233・クリック10・CTR0.8%・
    // 平均掲載順位9.1、単独の「空室状況」も表示回数189・クリック1・CTR0.5%・掲載順位6.6と、
    // 好順位にもかかわらずCTRがほぼ0のままだった。着地ページはいずれも本バリエーション
    // (/areas/osaka・kyoto・kochi・tokyo等、budget/onsen/tonightではない)と確認済み。
    // 「空室状況」と「空き状況」は表記が異なり(空室≠空き)、タイトルが「空室状況」のままでは
    // 最大のボリュームを持つ「空き状況」「ホテル 空き」系クエリの検索結果で完全一致・太字強調に
    // 乗れていなかった可能性がある。実クエリの表記に合わせてタイトル・説明文を「空き状況」に
    // 統一する(「空室」は説明文側に残し両方の語を拾う)。CTR崩壊(サイト全体、11/07〜)の影響が
    // 大きい可能性もあり、この変更だけで即改善するとは限らないため、来週以降のGSC定例確認で
    // このバリエーションのCTR推移を追跡すること。
    buildTitle: (p) => `${p.name}のホテル空き状況｜${searchCenterName(p)}周辺を価格が安い順 - どこいく`,
    buildDescription: (p) =>
      `${p.name}・${searchCenterName(p)}の中心部から半径3kmの空き状況(空室情報)を、価格が安い順に一覧表示。日付を指定した検索もできます。`,
    buildHeading: (name) => `${name}のホテル空室状況`,
    buildResultsHeading: (p, count) => `${p.name}(${searchCenterName(p)}周辺)のホテル空室一覧(安い順${count}件)`,
    buildIntroExtra: () => "",
    dateRange: thisWeekendRange,
    emptyMessage: "この日程では、条件に合う空室が見つかりませんでした。",
    // 2026-11-02: GSC28日間のページ別ドリルダウンで、budgetバリエーションではなく
    // weekend(本ページ)が「◯◯ 格安ホテル」「◯◯ ホテル 安い」系クエリの着地先に
    // なっているケースを複数確認(例: /areas/nara が表示回数566・クリック0・掲載順位18.8で
    // 全ページ中トップ、実クエリは「奈良 ホテル 安い」「奈良 格安ホテル」等)。本ページの
    // <title>・本文には「格安」「安い」という言葉が一語も含まれておらず、検索語との
    // 一致度の低さとキーワードの共食い(budgetページとの検索意図の重複)が起きている
    // 可能性がある。tonight/budget/onsenで実績のあるFAQ追加パターン(実クエリの言い回しを
    // 質問文にする)をweekendにも適用し、あわせて専用の格安ページへの内部リンク導線を
    // FAQ内でも明示する。
    buildFaq: (pref) => [
      {
        q: `${pref.name}でできるだけ安いホテルを探すには?`,
        a: `このページは${pref.name}全体ではなく、${searchCenterName(pref)}の中心部から半径3km以内で楽天トラベルに空室がある宿を、価格が安い順に表示しています。「1泊1万円以下」の条件に絞る場合は、一覧の上の「1万円以下の宿だけ探す」をご利用ください。`,
      },
      // 2026-12-19追記(営業戦略#5): GSCで「◯◯ ホテル 空き 状況」「ホテル空き状況」
      // 「ホテル空き」系クエリが表示回数の多くを占めるが、掲載順位は良い(6〜20位台)のに
      // クリックがほぼ0件だった。実際の言い回しに合わせた質問文を追加する。
      {
        q: `${pref.name}のホテルの空き状況は今どうなっていますか?`,
        a: `このページで${searchCenterName(pref)}の中心部(半径3km以内)の空き状況を、価格が安い順に一覧表示しています。表示は楽天トラベルのページ更新時点の情報です。最新の空き状況・予約の可否は、各宿の予約ページで改めてご確認ください。別の日程の空き状況を調べたい場合は、上部の検索フォームから日付を変えて検索できます。`,
      },
    ],
  },
  onsen: {
    key: "onsen",
    pathSuffix: "/onsen",
    navLabel: "温泉宿だけ探す",
    buildTitle: (p) => `${p.name}の温泉宿 空室一覧｜${searchCenterName(p)}周辺を価格が安い順 - どこいく`,
    buildDescription: (p) =>
      `${p.name}・${searchCenterName(p)}の中心部から半径3kmで空室のある温泉宿を、価格が安い順に一覧表示。日付を指定した検索もできます。`,
    buildHeading: (name) => `${name}の温泉宿 空室状況`,
    buildResultsHeading: (p, count) => `${p.name}(${searchCenterName(p)}周辺)の温泉宿 空室一覧(安い順${count}件)`,
    buildIntroExtra: (p) =>
      `こちらは楽天トラベルの温泉宿条件で絞り込んだ結果で、対象は${searchCenterName(p)}の中心部から半径3km以内です。`,
    dateRange: thisWeekendRange,
    filters: { onsen: true },
    emptyMessage: "この日程では、条件に合う温泉宿の空室が見つかりませんでした。",
    // 2026-11-01: GSC実クエリで「どこいく 札幌」(28日間143表示・掲載順位7.4位・クリック0件)
    // のように県庁所在地名を含む検索が、実際には都道府県名のみの本ページ(/areas/hokkaido/onsen)に
    // ヒットしていると判明。tonight/budgetバリエーション(2026-09-17・09-02)と同じ理由付けで、
    // 県庁所在地名をFAQ本文に自然な形で追加し、検索語との一致度を上げる。
    buildFaq: (pref) => [
      {
        q: `${pref.name}内の離れた温泉地の宿も表示されますか?`,
        a: `表示されません。このページの対象は${searchCenterName(pref)}の中心部から半径3km以内の温泉宿です。${
          onsenAreasInPrefecture(pref.middleClassCode).length > 0
            ? `${onsenAreasInPrefecture(pref.middleClassCode)
                .map((a) => a.name)
                .join("・")}は、このページ上部のリンクから温泉地ごとのページをご覧ください。その他の温泉地は、予約サイトで温泉地名を指定してご確認ください。`
            : `${pref.name}内の離れた温泉地の宿を探す場合は、予約サイトで温泉地名を指定してご確認ください。`
        }`,
      },
    ],
  },
  tonight: {
    key: "tonight",
    pathSuffix: "/tonight",
    navLabel: "今夜泊まれる宿(直前予約)",
    // 2026-09-09: GSC×SERPクラスタリング分析(SEOクラスタリング分析_2026-09-09.md)で、
    // このバリエーションが対応する「空き状況・空室・AI会話型」クラスタは掲載順位8〜20位台と
    // 好位置にありながらCTRがほぼ0%と判明。原因の一つとして、GSC実クエリに頻出する
    // 「空き状況」「空室状況」「空室」という言葉がタイトル・meta descriptionに一語も
    // 含まれていなかった(「直前予約」という同義だが非一致の言葉のみ)ことを特定し、
    // 検索意図の言葉をそのままタイトル冒頭に反映した。
    buildTitle: (p) => `${p.name}のホテル空室状況｜今夜泊まれる${searchCenterName(p)}周辺の宿 - どこいく`,
    buildDescription: (p) =>
      `${p.name}・${searchCenterName(p)}の中心部から半径3kmで今夜泊まれる空室ホテルを、価格が安い順に一覧表示。直前予約・弾丸旅行にも。`,
    buildHeading: (name) => `${name}で今夜泊まれる宿(直前予約)`,
    buildResultsHeading: (p, count) => `${p.name}(${searchCenterName(p)}周辺)で今夜泊まれる宿(安い順${count}件)`,
    buildIntroExtra: () =>
      `急な出張や弾丸旅行向けに、今日チェックイン・翌日チェックアウトの条件で探しています。`,
    dateRange: tonightRange,
    emptyMessage: "本日チェックインの条件では、空室が見つかりませんでした。",
    // 2026-09-17: GSC実クエリで「大分市 ホテル 直前予約」「京都市 ホテル 直前予約」等、
    // 都道府県名ではなく県庁所在地名で検索されるケースが多数(10都市以上)確認されたが、
    // ページ本文には都道府県名しか登場しておらず、検索語との一致度が低かった可能性がある。
    // 出張(「出張」自体を含むクエリは実際には0件だった)ではなく、県庁所在地名との
    // 表記ゆれが実態と判断し、FAQで自然な形で県庁所在地名に言及する。
    buildFaq: (pref) => [
      {
        q: `${pref.capital}でも今夜泊まれる宿はありますか?`,
        a: `このページは${searchCenterName(pref)}の中心部から半径3km以内で、今日チェックイン・翌日チェックアウトの空室を価格の安い順に表示しています。`,
      },
      {
        q: "急な出張で今日中にホテルを決めたいのですが、対応できますか?",
        a: "はい。当日チェックインの条件で取得した空室を表示しています。表示はページ更新時点の情報のため、最新の空室は予約ページ(楽天トラベル)でご確認ください。",
      },
    ],
  },
  budget: {
    key: "budget",
    pathSuffix: "/budget",
    navLabel: "1万円以下の宿だけ探す",
    buildTitle: (p) => `${p.name}の格安ホテル｜${searchCenterName(p)}周辺・1万円以下の空室 - どこいく`,
    buildDescription: (p) =>
      `${p.name}・${searchCenterName(p)}の中心部から半径3kmで、1泊1万円以下の空室ホテルを価格が安い順に一覧表示。日付を指定した検索もできます。`,
    buildHeading: (name) => `${name}の格安ホテル(1万円以下)`,
    buildResultsHeading: (p, count) => `${p.name}(${searchCenterName(p)}周辺)の格安ホテル一覧(安い順${count}件)`,
    buildIntroExtra: () =>
      `こちらは指定人数での実料金が1泊1万円以下の宿だけを表示しています。`,
    dateRange: thisWeekendRange,
    filters: { maxCharge: 10000 },
    maxDisplayCharge: 10000,
    emptyMessage: "この日程では、1万円以下の条件に合う空室が見つかりませんでした。",
    // 2026-09-02: GSC実クエリ(「◯◯ 格安ホテル」「◯◯ ホテル 安い」等)の言い回しに沿ったFAQ。
    // 表示回数はあるがクリック0という状態を受けて追加(nara/budget等で確認済み)。
    buildFaq: (pref) => [
      {
        q: `${pref.name}で1泊1万円以下のホテルはどう探せばいい?`,
        a: `このページでは、指定した人数での実料金が1泊1万円以下の宿だけを、価格の安い順に絞り込んで表示しています。対象は代表地点の周辺(半径3km)で、表示はページ更新時点の情報です。`,
      },
      {
        q: `${pref.name}の格安ホテルは今日・明日でも予約できる?`,
        a: `このページの表示日程は週末の例ですが、直前予約(当日チェックイン)を探したい場合は「今夜泊まれる宿」のページで同じエリアの空室を確認できます。トップページの検索フォームから、ご自身の希望日程で改めて絞り込むことも可能です。`,
      },
      {
        q: "表示されている金額は本当にその値段で泊まれますか?",
        a: "検索時に指定した人数で実際に予約できるプランの料金を表示しています(部屋単位の目安ではなく、指定人数条件に一致する料金です)。最終的な金額・空室状況は、予約ページ(楽天トラベル)で改めてご確認ください。",
      },
      // 2026-09-29: BigQuery定例確認で/areas/nara/budgetが全ページ中最多の表示回数(629)
      // ながらクリック0(平均掲載順位16.6=2ページ目)と判明。ページ内容自体は既に
      // 作り込み済み(上記FAQ等)のため、コンテンツの「量」ではなく検索意図に応える
      // 「質」を補う一問として、実際に鉄道会社の時刻表サイトで検証した所要時間
      // (京都から奈良まで約45分・大阪から約50分)を根拠に追加。奈良を拠点にせず
      // 日帰りする旅行者も多いという実態に即した、格安宿を探す動機の裏付けとなる内容。
      // 数値を創作しないという方針に従い、他県分は一般論のみに留める。
      ...(pref.middleClassCode === "nara"
        ? [
            {
              q: "奈良は大阪・京都から日帰りもできると聞きますが、宿泊する意味はありますか?",
              a: "京都駅から奈良駅までは電車で約45分、大阪駅からも約50分の距離で、日帰り観光も可能です。一方で、朝早くから鹿や寺社をゆっくり見て回りたい場合や、大阪・京都の宿泊料金が混雑期に高騰している場合は、奈良に1泊した方が結果的に安く・余裕を持って回れることがあります。このページでは、そうした比較の判断材料として奈良市周辺の1万円以下の空室を価格順に表示しています。",
            },
          ]
        : []),
    ],
  },
};

export const AREA_VARIANT_LIST: AreaVariant[] = Object.values(AREA_VARIANTS);
