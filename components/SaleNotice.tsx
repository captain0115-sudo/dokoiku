import { encodeLink } from "@/lib/affiliateLink";
import SaleNoticeLink from "@/components/SaleNoticeLink";
import { RAKUTEN_SALE, buildRakutenAffiliateUrl } from "@/lib/rakutenSale";

/** 開催中の楽天トラベルセールの案内。page は GA4 の sale_click に付ける識別子 */
export default function SaleNotice({ page }: { page: string }) {
  return (
    <SaleNoticeLink
      encodedUrl={encodeLink(buildRakutenAffiliateUrl(RAKUTEN_SALE.url))}
      name={RAKUTEN_SALE.name}
      endsAt={RAKUTEN_SALE.endsAt}
      endsLabel={RAKUTEN_SALE.endsLabel}
      page={page}
    />
  );
}
