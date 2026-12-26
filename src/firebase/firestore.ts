import {
  collection, doc,
  getDocs, addDoc, setDoc, updateDoc, deleteDoc, writeBatch,
  query, orderBy, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { db } from './config';
import { toJstDateStr, today } from '../utils/date';
import type { Board, BoardSettings, Card, Edge, FirestoreBoard, FirestoreCard, FirestoreEdge } from '../types';

// ── helpers ──────────────────────────────────────────────────────────────────

const boardsCol = (uid: string) => collection(db, 'users', uid, 'boards');
const cardsCol  = (uid: string, boardId: string) => collection(db, 'users', uid, 'boards', boardId, 'cards');
const edgesCol  = (uid: string, boardId: string) => collection(db, 'users', uid, 'boards', boardId, 'edges');

function toDateStr(ts: unknown): string {
  if (ts instanceof Timestamp) return toJstDateStr(ts.toDate());
  if (typeof ts === 'string')   return ts;
  return today();
}

// ── Boards ───────────────────────────────────────────────────────────────────

export async function fetchBoards(uid: string): Promise<Board[]> {
  const snap = await getDocs(query(boardsCol(uid), orderBy('order')));
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as FirestoreBoard) }));
}

export async function createBoard(uid: string, name: string, order: number): Promise<string> {
  const data: FirestoreBoard = {
    uid, name, order,
    columns: ['やりたいこと', 'こなすべき小タスク', 'アウトプット'],
    createdAt: today(),
  };
  const ref = await addDoc(boardsCol(uid), data);
  return ref.id;
}

export async function updateBoard(uid: string, boardId: string, patch: Partial<FirestoreBoard>): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'boards', boardId), patch as Record<string, unknown>);
}

/** 1 回のまとめ書き込み（バッチ）に入れられる件数の上限は 500。余裕を持たせて区切る */
const BATCH_LIMIT = 450;

export async function deleteBoard(uid: string, boardId: string): Promise<void> {
  // カード・エッジも削除する。件数が多くてもバッチの上限を超えないよう区切って書き込む
  const [cardSnap, edgeSnap] = await Promise.all([
    getDocs(cardsCol(uid, boardId)),
    getDocs(edgesCol(uid, boardId)),
  ]);
  const refs = [...edgeSnap.docs, ...cardSnap.docs].map(d => d.ref);
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_LIMIT).forEach(ref => batch.delete(ref));
    await batch.commit();
  }
  // ボード本体は最後に消す（途中で失敗しても、ボードが一覧から消えてカードだけ残る状態にしない）
  await deleteDoc(doc(db, 'users', uid, 'boards', boardId));
}

/**
 * ボード固有の設定を書き換える。`settings.項目名` の形で指定した項目だけを更新するので、
 * ほかの設定項目（他の端末で追加された項目を含む）を上書きしない。
 */
export async function updateBoardSettings(uid: string, boardId: string, patch: Partial<BoardSettings>): Promise<void> {
  const fields = Object.fromEntries(Object.entries(patch).map(([key, value]) => [`settings.${key}`, value]));
  if (Object.keys(fields).length === 0) return;
  await updateDoc(doc(db, 'users', uid, 'boards', boardId), fields);
}

/** ボードの order をまとめて振り直す（並び替え後に呼ぶ） */
export async function reorderBoards(uid: string, boards: Board[]): Promise<void> {
  const batch = writeBatch(db);
  boards.forEach((b, i) => batch.update(doc(db, 'users', uid, 'boards', b.id), { order: i }));
  await batch.commit();
}

// ── Cards ────────────────────────────────────────────────────────────────────

export async function fetchCards(uid: string, boardId: string): Promise<Card[]> {
  const snap = await getDocs(query(cardsCol(uid, boardId), orderBy('order')));
  return snap.docs.map(d => {
    const data = d.data() as FirestoreCard;
    return {
      id: d.id,
      ...data,
      createdAt:   toDateStr(data.createdAt),
      completedAt: data.completedAt ? toDateStr(data.completedAt) : null,
    };
  });
}

/**
 * 新しいカードのIDを、書き込みより先に決める。
 * IDを先に決めて画面へ反映してから書き込むことで、通信待ち・オフライン時も操作がすぐ画面に出る。
 */
export const newCardId = (uid: string, boardId: string) => doc(cardsCol(uid, boardId)).id;

export async function createCard(uid: string, boardId: string, card: Card): Promise<void> {
  const { id, ...data } = card;
  await setDoc(doc(cardsCol(uid, boardId), id), { ...data, _ts: serverTimestamp() });
}

/**
 * カードの作成・接続線の作成・完了状態の変化を 1 回の書き込みでまとめて行う。
 * （カードだけ保存されて接続線が保存されない、といった中途半端な状態を防ぐ）
 */
export async function createLinkedCard(
  uid: string, boardId: string, card: Card, edge: Edge, doneChanged: Card[],
): Promise<void> {
  const batch = writeBatch(db);
  const { id: cardId, ...cardData } = card;
  const { id: edgeId, ...edgeData } = edge;
  batch.set(doc(cardsCol(uid, boardId), cardId), { ...cardData, _ts: serverTimestamp() });
  batch.set(doc(edgesCol(uid, boardId), edgeId), edgeData);
  doneChanged
    .filter(c => c.id !== cardId)
    .forEach(c => batch.update(doc(cardsCol(uid, boardId), c.id), { done: c.done, completedAt: c.completedAt }));
  await batch.commit();
}

export async function updateCard(uid: string, boardId: string, cardId: string, patch: Partial<Card>): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'boards', boardId, 'cards', cardId), patch as Record<string, unknown>);
}

export async function deleteCard(uid: string, boardId: string, cardId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'boards', boardId, 'cards', cardId));
}

/** カードの順序をまとめて更新（並び替え後に呼ぶ） */
export async function reorderCards(uid: string, boardId: string, cards: Card[]): Promise<void> {
  const batch = writeBatch(db);
  cards.forEach((c, i) => {
    batch.update(doc(db, 'users', uid, 'boards', boardId, 'cards', c.id), { order: i, col: c.col });
  });
  await batch.commit();
}

// ── Edges ────────────────────────────────────────────────────────────────────

export async function fetchEdges(uid: string, boardId: string): Promise<Edge[]> {
  const snap = await getDocs(edgesCol(uid, boardId));
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as FirestoreEdge) }));
}

/** 新しい接続線のIDを、書き込みより先に決める（newCardId と同じ理由） */
export const newEdgeId = (uid: string, boardId: string) => doc(edgesCol(uid, boardId)).id;

export async function createEdge(uid: string, boardId: string, edge: Edge): Promise<void> {
  const { id, ...data } = edge;
  await setDoc(doc(edgesCol(uid, boardId), id), data);
}

export async function deleteEdge(uid: string, boardId: string, edgeId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'boards', boardId, 'edges', edgeId));
}

/** カード削除時に関連エッジをまとめて削除 */
export async function deleteEdgesForCard(uid: string, boardId: string, cardId: string, edges: Edge[]): Promise<void> {
  const batch = writeBatch(db);
  edges
    .filter(e => e.src === cardId || e.tgt === cardId)
    .forEach(e => batch.delete(doc(db, 'users', uid, 'boards', boardId, 'edges', e.id)));
  await batch.commit();
}
