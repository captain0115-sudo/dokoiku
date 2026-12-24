import type { MetadataRoute } from "next";
import { PREFECTURES } from "@/lib/prefectures";
import { AREA_VARIANT_LIST } from "@/lib/areaVariants";
import { ONSEN_AREAS } from "@/lib/onsenAreas";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.dokoiku.tokyo";

  // 都道府県 x バリエーション(週末/温泉宿/今夜泊まれる宿)の全組み合わせ。
  // ロングテールSEO対策(2026-07-31)で温泉宿・直前予約ページを追加。
  const areaPages: MetadataRoute.Sitemap = PREFECTURES.flatMap((pref) =>
    AREA_VARIANT_LIST.map((variant) => ({
      url: `${baseUrl}/areas/${pref.middleClassCode}${variant.pathSuffix}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: variant.key === "weekend" ? 0.7 : 0.6,
    }))
  );

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      // 季節特集: 年末年始(12/30〜1/1)。成長戦略(年末年始特集を10月中に作成・公開)
      // に基づき、繁忙期より前に公開してGoogleのクロール・インデックスに猶予を
      // 持たせる狙い(2026-10-08追加)。スポーツの日特集(10/12終了)が過ぎたら、
      // 上のエントリをこちらに交代し、トップページ・Footerの導線もこちらに切り替える。
      url: `${baseUrl}/newyear2027`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      // 季節特集: 成人の日3連休(1/9〜1/11)。年末年始の次(2026-12-04追加)。
      url: `${baseUrl}/seijin2027`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.7,
    },
    {
      // 季節特集: 春分の日3連休(3/20〜3/22)。1月に予約が動く時期に合わせて
      // 12月に公開しておく(2026-12-04追加)。
      url: `${baseUrl}/shunbun2027`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      // 季節特集: 建国記念の日(2/11)。営業戦略#6(2月の旅行需要・卒業旅行の切り口、
      // 2026-12-11追加)。2027年は木曜で3連休にならないため1泊の日程。
      url: `${baseUrl}/kenkoku2027`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.7,
    },
    {
      // 季節特集: ゴールデンウィーク前半(5/1〜5/3)。検索エンジンに登録される時間を
      // 見込み、予定(1/15まで)より前倒しで公開した(2026-12-24追加)。
      url: `${baseUrl}/gw2027`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    // 温泉地ページ(2026-12-04追加)
    {
      url: `${baseUrl}/onsen`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
    },
    ...ONSEN_AREAS.map((area) => ({
      url: `${baseUrl}/onsen/${area.slug}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...areaPages,
  ];
}
