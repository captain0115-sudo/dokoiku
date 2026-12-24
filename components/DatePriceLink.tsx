"use client";

import { track } from "@vercel/analytics";
import { sendGAEvent } from "@next/third-parties/google";
import { useDecodedLink } from "@/components/useDecodedLink";

/** 日付別の最安値の表から、その日程の予約ページへ送るリンク */
export default function DatePriceLink({
  encodedUrl,
  hotelName,
  price,
}: {
  encodedUrl: string;
  hotelName: string;
  price: number;
}) {
  const href = useDecodedLink(encodedUrl);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored nofollow"
      onClick={() => {
        // 宿カードと同じイベント名で送り、placement で表からのクリックを区別する
        const payload = { hotelName, price, highlighted: false, placement: "date_table" };
        track("hotel_click", payload);
        sendGAEvent("event", "hotel_click", payload);
      }}
      className="underline hover:text-accent"
    >
      {hotelName}
    </a>
  );
}
