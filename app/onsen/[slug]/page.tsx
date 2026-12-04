import type { Metadata } from "next";
import OnsenAreaPage, { buildOnsenMetadata } from "@/components/OnsenAreaPage";

// 県別ページ(app/areas/[code]/page.tsx)と同じ設定
export const revalidate = 3600;
export const dynamicParams = true;

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return buildOnsenMetadata(params.slug);
}

export default function Page({ params }: Props) {
  return <OnsenAreaPage slug={params.slug} />;
}
