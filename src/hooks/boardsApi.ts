import type { Board, BoardLocal, BoardSettings } from '../types';

/** Firestore版(useBoards)とデモ版(useLocalBoards)が共通で満たすインターフェース */
export interface BoardsApi {
  boards: Board[];
  currentBoard: BoardLocal | null;
  currentBoardId: string | null;
  setCurrentBoardId: (id: string) => void;
  loading: boolean;
  saving: boolean;
  /** ボードを作成し、そのボードに切り替える */
  addBoard: (name: string, columns: readonly string[]) => Promise<void>;
  renameBoard: (boardId: string, name: string) => Promise<void>;
  removeBoard: (boardId: string) => Promise<void>;
  /** ボードを指定した ID の順に並べ直す（order を 0 から振り直す） */
  reorderBoards: (orderedIds: string[]) => Promise<void>;
  /** ボード固有の設定を変更する（指定した項目だけを書き換える） */
  updateBoardSettings: (boardId: string, patch: Partial<BoardSettings>) => Promise<void>;
  updateColumnNames: (columns: string[]) => Promise<void>;
  addCard: (col: number, title: string) => Promise<void>;
  /** カードを追加し、同時に linkTo のカードとつなぐ（向きは列の左右で決まる） */
  addLinkedCard: (col: number, title: string, linkTo: string) => Promise<void>;
  removeCard: (cardId: string) => Promise<void>;
  /** カードのタイトルを変更する */
  renameCard: (cardId: string, title: string) => Promise<void>;
  toggleCardDone: (cardId: string) => Promise<void>;
  moveCard: (cardId: string, toCol: number, beforeId: string | null) => Promise<void>;
  addEdge: (src: string, tgt: string) => Promise<boolean>;
  removeEdge: (edgeId: string) => Promise<void>;
}
