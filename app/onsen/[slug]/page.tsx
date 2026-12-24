import type { Metadata } from "next";
import OnsenAreaPage, { buildOnsenMetadata } from "@/components/OnsenAreaPage";

// 県別ページ(app/areas/[code]/page.tsx)と同じ設定
export const revalidate = 3600;
export const dynamicParams = true;
// 日付別の最安値は間隔を空けて取得するため、初回は10秒前後かかることがある
export const maxDuration = 60;

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return buildOnsenMetadata(params.slug);
}

export default function Page({ params }: Props) {
  return <OnsenAreaPage slug={params.slug} />;
}
