import { Suspense } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import HomeSearch from "@/components/HomeSearch";
import { thisWeekendRange, tomorrowRange } from "@/lib/dates";
import { REGION_LABELS, prefecturesInRegion, type RegionKey } from "@/lib/prefectures";
import { ONSEN_AREAS } from "@/lib/onsenAreas";
import SaleNotice from "@/components/SaleNotice";
import TravelExtras from "@/components/TravelExtras";

// SEO監査(2026-08-28)で判明: フッターは47都道府県の「通常(週末)」ページのみにリンクしており、
// 温泉宿限定(onsen)・今夜泊まれる宿(tonight)・1万円以下(budget)の3バリエーション(計141ページ)は
// トップページから直接たどり着けず、都道府県ページ内の「他の探し方」経由でしか発見できなかった
// (ホームページ直下からのリンクが無いとcrawlされにくい)。主要エリアの組み合わせを
// トップページに追加し、ホームから1クリックで到達できるようにする。
//
// 2026-09-29 BigQuery定例確認(seo_conversion_summary)で判明: /areas/nara/budgetが
// 全ページ中最多の表示回数(629)を持ちながらGSCクリック0件(平均掲載順位16.6=2ページ目)。
// このバリエーションページはフッター(weekendのみ全県リンク)からも2ホップ目でしか
// 到達できず、表示回数上位のわりに内部リンクの評価が薄かった。他の候補(福岡/沖縄の
// budget)と入れ替えず追加する形でリンクを増やし、直接の被リンク評価を強化する。
const POPULAR_VARIANT_LINKS = [
  { href: "/areas/tokyo/onsen", label: "東京都の温泉宿" },
  { href: "/areas/osaka/tonight", label: "大阪府で今夜泊まれる宿" },
  { href: "/areas/okinawa/budget", label: "沖縄県の格安ホテル(1万円以下)" },
  { href: "/areas/hokkaido/onsen", label: "北海道の温泉宿" },
  { href: "/areas/kyoto/tonight", label: "京都府で今夜泊まれる宿" },
  { href: "/areas/fukuoka/budget", label: "福岡県の格安ホテル(1万円以下)" },
  { href: "/areas/nara/budget", label: "奈良県の格安ホテル(1万円以下)" },
];

const FAQ_ITEMS = [
  {
    // LLMO対応(2026-10-02): 楽天トラベル等で直接検索する場合との違いを、ユーザーが
    // 実際に比較検討する際の疑問にそのまま答える形で明文化。誇大表現を避け、実装
    // (app/api/hotels/route.tsのtargetPrefectures、複数都道府県を1回の検索で横断集計する
    // 挙動)で裏付けられる事実のみを書く。FAQPage構造化データにも含まれるため、
    // AIアシスタントへの引用・推薦のされやすさ(LLMO)にも寄与する想定
    q: "楽天トラベルなどで直接検索するのと何が違いますか?",
    a: "楽天トラベル等の通常の検索は、先に行き先(都道府県・エリア)を1つ決めてから日程を指定する仕組みです。どこいくは逆に、日付と起点からの範囲(距離または地方)だけ指定すれば、複数の都道府県の空室を1回の検索でまたいで価格順に比較できます。調べる範囲は各都道府県の県庁所在地の周辺(半径3km、東京都は新宿周辺)です。行き先の候補をまだ絞れていない時に、1回の操作で広いエリアの安い順一覧を見られる点が違いです。",
  },
  {
    q: "行き先を決めずに検索して大丈夫ですか?",
    a: "検索結果ではホテル名・写真・口コミ評価・起点からの距離を確認してから選べます。自動で予約されることはなく、実際に泊まるホテルは表示された候補の中から自分で選んで予約ページに進む形です。",
  },
  {
    q: "表示されている価格は本当にその金額で泊まれますか?",
    a: "検索時に指定した人数で実際に予約できるプランの料金を表示しています(部屋単位の目安ではなく、指定人数条件に一致する料金です)。最終的な金額・空室状況は、予約ページ(楽天トラベル)で改めてご確認ください。",
  },
  {
    q: "どこいくで直接予約できますか?",
    a: "どこいくは日付・距離を起点にホテルを検索・比較するためのサービスです。実際の予約は提携先の楽天トラベルのページで行います。",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.a,
    },
  })),
};

// 2026-08-20: それまで"use client"のページ全体だったため、useSearchParams+Suspenseの
// 構造上、生HTML(サーバーレンダリング結果)にH1すら含まれていないことが判明していた
// (2026-08-14のIA改善時に既知の課題として記録、[[ia-ux-proposal-2026-08-14]]参照)。
// H1・特徴紹介・使い方・こんな時に・FAQ等の静的な部分をサーバーコンポーネントに戻し、
// 検索フォーム・検索結果(useState/useSearchParamsが必要な部分)だけを
// components/HomeSearch.tsx (クライアントコンポーネント)に切り出した。
export default function Home() {
  const weekend = thisWeekendRange();
  const tomorrow = tomorrowRange();

  return (
    <main className="max-w-3xl mx-auto px-4 py-14">
      <header className="relative overflow-hidden rounded-3xl border border-line bg-accentSoft px-6 py-10 sm:px-10 sm:py-16 mb-10">
        {/* taste-skill試験導入(2026-09-24): ぼかし円2つ(いわゆるAI臭のある装飾)を、
            意図のあるドットグリッドパターンに置き換え。マスクで右下に向けて減衰させ、
            背景として主張しすぎないようにしている */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle, #24417A33 1px, transparent 1px)",
            backgroundSize: "20px 20px",
            maskImage:
              "linear-gradient(to bottom right, black, transparent 75%)",
            WebkitMaskImage:
              "linear-gradient(to bottom right, black, transparent 75%)",
          }}
        />
        <div className="relative">
          <div className="mb-5">
            <Logo />
          </div>
          <h1 className="font-display font-black text-3xl md:text-5xl text-ink leading-tight max-w-sm">
            行き先じゃなく、
            <br className="sm:hidden" />
            日付から。
          </h1>
          <p className="text-sub mt-4 font-body text-sm md:text-base max-w-md">
            日付と起点からの範囲で、今空いているホテルを価格順に見つけます。
          </p>
          <Link
            href="/newyear2027"
            className="inline-flex items-center gap-1.5 mt-6 px-4 py-2 rounded-full bg-white border border-line text-ink text-xs font-mono font-semibold hover:border-accent hover:bg-white/80 transition"
          >
            🎍 季節特集: 年末年始(12/30〜1/1)の空室ホテルを見る
          </Link>
          <Link
            href="/shunbun2027"
            className="inline-flex items-center gap-1.5 mt-2 sm:ml-2 px-4 py-2 rounded-full bg-white border border-line text-ink text-xs font-mono font-semibold hover:border-accent hover:bg-white/80 transition"
          >
            🌸 3月の3連休(3/20〜22)の空室ホテルを見る
          </Link>
        </div>
      </header>

      <SaleNotice page="home" />

      <Suspense
        fallback={
          <div
            id="search-form"
            className="h-64 rounded-2xl border border-line bg-surface animate-pulse"
            aria-hidden="true"
          />
        }
      >
        <HomeSearch />
      </Suspense>

      {/* 2026-09-16: 「地方で選ぶ」モードでも起点住所の入力が必須になっており、
          都道府県を選ぶだけの人には不要な手間になっていた(ユーザー指摘)。起点入力なしで
          即座に都道府県別ページ(/areas/[code]、SEO用に作り込み済み・地方ごとの内部リンクも
          既存)へ飛べる近道をトップページに追加した。検索フォームの挙動自体は変更していない。 */}
      <section className="mt-10">
        <details className="rounded-2xl border border-line bg-surface p-4 group">
          <summary className="font-display font-bold text-ink text-base cursor-pointer list-none flex items-center justify-between gap-2">
            都道府県からすぐ探す(起点の入力は不要です)
            <span className="text-sub text-xs font-mono shrink-0 group-open:rotate-180 transition-transform">
              ▼
            </span>
          </summary>
          <p className="text-sub text-xs font-body leading-relaxed mt-2 mb-4">
            地方ごとにまとめた都道府県一覧です。タップすると、その都道府県で今空いている宿を価格の安い順にすぐ確認できます。
          </p>
          <div className="flex flex-col gap-3">
            {(Object.keys(REGION_LABELS) as RegionKey[]).map((key) => (
              <div key={key}>
                <p className="text-sub text-xs font-mono tracking-wideLabel uppercase mb-2">
                  {REGION_LABELS[key]}
                </p>
                <div className="flex flex-wrap gap-2">
                  {prefecturesInRegion(key).map((p) => (
                    <Link
                      key={p.middleClassCode}
                      href={`/areas/${p.middleClassCode}`}
                      className="pill-button pill-button-inactive text-xs"
                    >
                      {p.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>
      </section>

      {/* 2026-10-02 GSC調査で判明: /areas/[code]/budget(1万円以下)バリエーションが
          軒並み平均掲載順位18〜40位台(2〜4ページ目)に沈んでおり、表示回数は数百〜
          1000件超あってもクリック0件という状態が複数県で同時発生していた(例:
          nara/budget 1,231回表示・0クリック・18.0位、okinawa/budget 212回・0件・39.5位、
          kagoshima/budget 196回・0件・38.5位)。トップページの「人気の探し方」では
          budgetバリエーションを3県分しかリンクしておらず(POPULAR_VARIANT_LINKS)、
          残り44県分のbudgetページはトップページから直接たどり着けていなかった
          ([[seo-win-pattern]]2026-08-28指摘の内部リンク不足が、budgetバリエーションでは
          未解消のまま残っていたと判断)。weekendバリエーション(都道府県からすぐ探す)と
          同じ形で全47都道府県分へのリンクを追加し、内部リンク評価を底上げする。 */}
      <section className="mt-10">
        <details className="rounded-2xl border border-line bg-surface p-4 group">
          <summary className="font-display font-bold text-ink text-base cursor-pointer list-none flex items-center justify-between gap-2">
            格安ホテル(1万円以下)からすぐ探す
            <span className="text-sub text-xs font-mono shrink-0 group-open:rotate-180 transition-transform">
              ▼
            </span>
          </summary>
          <p className="text-sub text-xs font-body leading-relaxed mt-2 mb-4">
            地方ごとにまとめた都道府県一覧です。タップすると、その都道府県で1泊1万円以下の空室だけを価格の安い順にすぐ確認できます。
          </p>
          <div className="flex flex-col gap-3">
            {(Object.keys(REGION_LABELS) as RegionKey[]).map((key) => (
              <div key={key}>
                <p className="text-sub text-xs font-mono tracking-wideLabel uppercase mb-2">
                  {REGION_LABELS[key]}
                </p>
                <div className="flex flex-wrap gap-2">
                  {prefecturesInRegion(key).map((p) => (
                    <Link
                      key={p.middleClassCode}
                      href={`/areas/${p.middleClassCode}/budget`}
                      className="pill-button pill-button-inactive text-xs"
                    >
                      {p.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>
      </section>

      <div className="mt-10 [&>aside]:mb-0">
        <TravelExtras page="home" />
      </div>

      {/* 温泉地ページ(2026-12-04追加)。県別ページは県庁所在地の周辺しか調べないため */}
      <section className="mt-10">
        <h2 className="font-display font-bold text-ink text-base mb-2">
          温泉地からすぐ探す
        </h2>
        <p className="text-sub text-xs font-body leading-relaxed mb-3">
          今週末に空室のある温泉宿を、大人2名の料金が安い順に確認できます。
        </p>
        <div className="flex flex-wrap gap-2">
          {ONSEN_AREAS.map((a) => (
            <Link
              key={a.slug}
              href={`/onsen/${a.slug}`}
              className="pill-button pill-button-inactive text-xs"
            >
              {a.name}
            </Link>
          ))}
        </div>
      </section>

      {/* SEO監査(2026-08-13)で指摘: H2見出しが一切なくサービス説明が薄いとのことで追加。
          既存機能の説明のみで、実績・効果を誇張する表現は入れない。 */}
      <section className="mt-14">
        <h2 className="font-display font-bold text-xl text-ink mb-4">
          どこいくの特徴
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-body font-semibold text-sm text-ink mb-1">
              行き先じゃなく日付から探す
            </p>
            <p className="text-sub text-xs font-body leading-relaxed">
              先に「いつ空いているか」を決めてから、その日程で泊まれる宿を探せます。行き先を先に決めなくても検索できます。
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-body font-semibold text-sm text-ink mb-1">
              価格順で一覧表示
            </p>
            <p className="text-sub text-xs font-body leading-relaxed">
              検索結果は宿泊料金の安い順に並びます。一件ずつ開いて比較する手間を減らせます。
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-body font-semibold text-sm text-ink mb-1">
              起点からの範囲・地方で絞り込み
            </p>
            <p className="text-sub text-xs font-body leading-relaxed">
              起点から◯km圏内、または地方単位(関東・関西など)で検索範囲を指定できます。複数エリアの空室を一度に比較できます。
            </p>
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display font-bold text-xl text-ink mb-6">
          使い方
        </h2>
        {/* taste-skill試験導入(2026-09-24): 直前・直後のセクションと同じ「3カードグリッド」
            が3連続していた(特徴/使い方/こんな時に)ため、ここだけ番号+接続線のステップ形式に
            変えてレイアウトの単調さを崩している(Section-Layout-Repetition Banへの対応) */}
        <ol className="grid gap-6 sm:grid-cols-3 list-none">
          {[
            "チェックイン・チェックアウトの日付を入力します。",
            "行き先の範囲(起点からの距離、または地方)を必要に応じて指定します。",
            "検索ボタンを押すと、条件に合う宿が価格順に一覧表示されます。",
          ].map((text, i) => (
            <li key={text}>
              <div className="flex items-center gap-3">
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-accent text-white font-mono text-sm font-semibold shrink-0">
                  {i + 1}
                </span>
                {i < 2 && (
                  <span
                    aria-hidden="true"
                    className="hidden sm:block h-px flex-1 bg-line"
                  />
                )}
              </div>
              <p className="text-sub text-xs font-body leading-relaxed mt-3">
                {text}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10">
        <h2 className="font-display font-bold text-xl text-ink mb-4">
          こんな時に
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            href={`/?checkin=${weekend.checkinDate}&checkout=${weekend.checkoutDate}#search-form`}
            className="block rounded-2xl border border-line bg-surface p-4 hover:border-accent hover:bg-accentSoft transition"
          >
            <p className="text-2xl mb-2" aria-hidden="true">🗓️</p>
            <p className="font-body font-semibold text-sm text-ink mb-1">
              週末の予定がまだ決まっていない
            </p>
            <p className="text-sub text-xs font-body leading-relaxed">
              行き先を決める前に、今週末空いている日程から旅先を考えたい時に。タップで今週末の日程を入力します。
            </p>
          </Link>
          <Link
            href={`/?checkin=${tomorrow.checkinDate}&checkout=${tomorrow.checkoutDate}&band=shortTrip#search-form`}
            className="block rounded-2xl border border-line bg-surface p-4 hover:border-accent hover:bg-accentSoft transition"
          >
            <p className="text-2xl mb-2" aria-hidden="true">💼</p>
            <p className="font-body font-semibold text-sm text-ink mb-1">
              出張や帰省のついでに
            </p>
            <p className="text-sub text-xs font-body leading-relaxed">
              日程は決まっているが行き先の候補は絞れていない時に。タップで明日の日程・小旅行圏(〜250km)を入力します。
            </p>
          </Link>
          <Link
            href="/#search-form"
            className="block rounded-2xl border border-line bg-surface p-4 hover:border-accent hover:bg-accentSoft transition"
          >
            <p className="text-2xl mb-2" aria-hidden="true">💴</p>
            <p className="font-body font-semibold text-sm text-ink mb-1">
              1軒にこだわらず、安さ優先で
            </p>
            <p className="text-sub text-xs font-body leading-relaxed">
              特定のホテルではなく、条件に合う中で価格が安い宿を優先して選びたい時に。安い順表示が標準です。
            </p>
          </Link>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display font-bold text-xl text-ink mb-4">
          人気の探し方
        </h2>
        <div className="flex flex-wrap gap-2">
          {POPULAR_VARIANT_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="pill-button pill-button-inactive text-xs"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      {/* IA改善提案(2026-08-14)への対応:「行き先を決めずに予約」という逆転した
          行動フローへの心理的不安に先回りして答えるFAQセクション */}
      <section className="mt-10 mb-4">
        <h2 className="font-display font-bold text-xl text-ink mb-4">
          よくある質問
        </h2>
        <div className="flex flex-col gap-3">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.q}
              className="rounded-2xl border border-line bg-surface p-4 group"
            >
              <summary className="font-body font-semibold text-sm text-ink cursor-pointer list-none flex items-center justify-between gap-2">
                {item.q}
                <span className="text-sub text-xs font-mono shrink-0 group-open:rotate-180 transition-transform">
                  ▼
                </span>
              </summary>
              <p className="text-sub text-xs font-body leading-relaxed mt-2">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </main>
  );
}
