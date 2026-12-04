import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import { ONSEN_AREAS } from "@/lib/onsenAreas";
import { findPrefecture } from "@/lib/prefectures";

const title = "温泉地から空室を探す｜今週末の宿を2名料金の安い順 - どこいく";
const description = `${ONSEN_AREAS.slice(0, 5)
  .map((a) => a.name)
  .join("・")}など${ONSEN_AREAS.length}の温泉地について、今週末に空室のある宿を大人2名の料金が安い順に確認できます。`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/onsen" },
  openGraph: { title, description },
  twitter: { title, description },
};

export default function OnsenIndexPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-10">
      <div className="mb-6">
        <Link href="/">
          <Logo />
        </Link>
      </div>
      <h1 className="font-display font-black text-2xl sm:text-3xl text-ink mb-2">
        温泉地から空室を探す
      </h1>
      <p className="text-sub font-body text-sm leading-relaxed mb-6">
        温泉地を選ぶと、今週末の土曜日から1泊、大人2名1室で空室のある温泉宿を、価格が安い順に表示します。
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {ONSEN_AREAS.map((a) => (
          <li key={a.slug}>
            <Link
              href={`/onsen/${a.slug}`}
              className="block rounded-2xl border border-line bg-surface p-4 hover:bg-bg transition-colors"
            >
              <span className="block font-display font-bold text-ink text-base">
                {a.name}
              </span>
              <span className="block text-sub text-xs font-mono mt-1">
                {findPrefecture(a.prefCode)?.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
