const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 日時を日本時間（JST, UTC+9）の日付 YYYY-MM-DD にする。端末のタイムゾーン設定には左右されない */
export function toJstDateStr(date: Date): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 今日の日付（JST） */
export const today = () => toJstDateStr(new Date());

/** n 日前の日付（JST） */
export const daysAgo = (n: number) => toJstDateStr(new Date(Date.now() - n * DAY_MS));
