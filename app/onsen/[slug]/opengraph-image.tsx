import { findOnsenArea } from "@/lib/onsenAreas";
import { findPrefecture } from "@/lib/prefectures";
import { AREA_OG_IMAGE_SIZE, buildAreaVariantOgImage } from "@/lib/areaOgImage";

export const runtime = "edge";
export const alt = "どこいく | 温泉地の宿の空室状況";
export const size = AREA_OG_IMAGE_SIZE;
export const contentType = "image/png";

type Props = { params: { slug: string } };

export default function OnsenOpengraphImage({ params }: Props) {
  const area = findOnsenArea(params.slug);
  const pref = area ? findPrefecture(area.prefCode) : undefined;

  return buildAreaVariantOgImage(
    `${area?.name ?? "温泉地"}の宿 空室状況`,
    pref?.name,
    "今週末の空室を2名料金の安い順に"
  );
}
