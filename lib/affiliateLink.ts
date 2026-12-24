/**
 * 予約サイトへのアフィリエイトURLを、ページのHTMLやデータ部分にそのまま
 * 載せないための変換(2026-12-24追加)。
 *
 * 楽天アフィリエイトのクリックが2026-12-15だけで4,226回あり(普段は1日5回ほど)、
 * 売上もGA4のhotel_clickも増えていなかったため、巡回プログラムがHTML内のURLを
 * たどったと推定した。サーバーでは変換した文字列だけを出力し、ブラウザで
 * 表示された後に元のURLへ戻してhrefに入れる。秘密を守る暗号ではない。
 * JavaScriptを実行してリンクをたどる巡回プログラムには効かない。
 */
export function encodeLink(url: string): string {
  return btoa(encodeURIComponent(url));
}

export function decodeLink(encoded: string): string {
  return decodeURIComponent(atob(encoded));
}
