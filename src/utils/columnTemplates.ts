/** 新しいボードの列名の既定値 */
export const DEFAULT_COLUMNS = ['やりたいこと', 'こなすべき小タスク', 'アウトプット'] as const;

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
  {
    id: 'document',
    name: 'ドキュメントづくり',
    columns: ['疑問・検討しておくべき事項', '文章や図への落とし込み', 'ドキュメントとしての整理'],
  },
  {
    id: 'worry',
    name: '悩みごとの整理',
    columns: ['気になっていること', 'できそうな対応', '決めたこと・やること'],
  },
];
