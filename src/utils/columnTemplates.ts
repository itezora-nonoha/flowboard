/** 新しいボードの列名の既定値 */
export const DEFAULT_COLUMNS = ['1. 思いついた日', '2. やること', '3. 終わった日'] as const;

export interface ColumnTemplate {
  id: string;
  /** テンプレートの名前（作成ダイアログに表示する） */
  name: string;
  columns: readonly string[];
}

/**
 * 新しいボードを作るときに選べる列名のテンプレート（アプリに組み込み）。
 * 先頭が既定の選択。列名は作成後も列見出しで変更できる。
 */
export const COLUMN_TEMPLATES: readonly ColumnTemplate[] = [
  { id: 'default', name: '標準', columns: DEFAULT_COLUMNS },
  // {
  //   id: 'document',
  //   name: 'ドキュメントづくり',
  //   columns: ['疑問・検討しておくべき事項', '文章や図への落とし込み', 'ドキュメントとしての整理'],
  // },
  {
    id: 'worry',
    name: '悩みごとの整理',
    columns: ['1. 今悩んでいること', '2. 悩みに対する選択肢', '3. 今できること'],
  },
  {
    id: 'fact-emotion',
    name: '事実と感情を切り離す',
    columns: ['1. 直面した出来事', '2. それに対して抱いた感情', '3. 回避する方法'],
  },
  {
    id: 'anxiety',
    name: '不安を掃き出す',
    columns: ['1. 不安に感じていること', '2. ありうる今後の展開', '3. 今できる対策'],
  },
];
