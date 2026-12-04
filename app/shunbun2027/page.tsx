import FeaturePage, { buildFeatureMetadata } from "@/components/FeaturePage";
import { FEATURES } from "@/lib/features";

// ページは事前生成せず初回アクセス時に生成 → 1時間キャッシュ(ISR)。
export const revalidate = 3600;

export const metadata = buildFeatureMetadata(FEATURES.shunbun2027);

export default function Page() {
  return <FeaturePage feature={FEATURES.shunbun2027} />;
}
