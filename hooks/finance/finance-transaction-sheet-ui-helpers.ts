export const AUTO_LEDGER_NOT_BILL_MESSAGE =
  '这不是账单或支付凭证截图，请换一张支付成功页、账单详情或小票等图片。';

export type AlbumScanPhase = 'off' | 'scanning' | 'result' | 'error';

/** 相册识图结果时间片：`10.23 12:18` */
export function formatAlbumHappenedLabel(at: Date): string {
  const mm = at.getMonth() + 1;
  const dd = String(at.getDate()).padStart(2, '0');
  const hh = String(at.getHours()).padStart(2, '0');
  const mi = String(at.getMinutes()).padStart(2, '0');
  return `${mm}.${dd} ${hh}:${mi}`;
}
