export interface Card {
  id: string;
  col: number;
  title: string;
  done: boolean;
  createdAt: string;   // YYYY-MM-DD
  completedAt: string | null;
  order: number;
}

export interface Edge {
  id: string;
  src: string;  // card id
  tgt: string;  // card id
}

/**
 * ボード固有の設定（PC・スマホ共通。Firestore ではボードのドキュメントの `settings` に入れる）。
 * 項目を増やすときはここと DEFAULT_BOARD_SETTINGS（utils/boardSettings.ts）に足す。
 * 保存されていない項目は既定値として扱うので、既存のボードの移行はいらない。
 */
export interface BoardSettings {
  /** カードの並びを上下反転し、新しく追加したカード（order が大きいカード）を上に表示する */
  newestFirst: boolean;
  /** カードに作成日を表示する */
  showCreatedAt: boolean;
  /** 完了したカードに完了日を表示する */
  showCompletedAt: boolean;
}

export interface Board {
  id: string;
  name: string;
  columns: string[];
  order: number;
  createdAt: string;
  uid: string;
  /** ボード固有の設定。未設定の項目は既定値（boardSettingsOf で補う） */
  settings?: Partial<BoardSettings>;
}

// Firestore上の生データ（サブコレクションなのでboardIdは含まない）
export interface FirestoreCard extends Omit<Card, 'id'> {}
export interface FirestoreEdge extends Omit<Edge, 'id'> {}
export interface FirestoreBoard extends Omit<Board, 'id'> {}

// ローカル作業用（cards/edgesをインメモリで持つ）
export interface BoardLocal extends Board {
  cards: Card[];
  edges: Edge[];
}
