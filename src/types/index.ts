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

export interface Board {
  id: string;
  name: string;
  columns: string[];
  order: number;
  createdAt: string;
  uid: string;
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
