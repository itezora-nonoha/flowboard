import {
  collection, doc,
  getDocs, addDoc, updateDoc, deleteDoc, writeBatch,
  query, orderBy, serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { db } from './config';
import type { Board, Card, Edge, FirestoreBoard, FirestoreCard, FirestoreEdge } from '../types';

// ── helpers ──────────────────────────────────────────────────────────────────

const boardsCol = (uid: string) => collection(db, 'users', uid, 'boards');
const cardsCol  = (uid: string, boardId: string) => collection(db, 'users', uid, 'boards', boardId, 'cards');
const edgesCol  = (uid: string, boardId: string) => collection(db, 'users', uid, 'boards', boardId, 'edges');

function toDateStr(ts: unknown): string {
  if (ts instanceof Timestamp) return ts.toDate().toISOString().slice(0, 10);
  if (typeof ts === 'string')   return ts;
  return new Date().toISOString().slice(0, 10);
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
    createdAt: new Date().toISOString().slice(0, 10),
  };
  const ref = await addDoc(boardsCol(uid), data);
  return ref.id;
}

export async function updateBoard(uid: string, boardId: string, patch: Partial<FirestoreBoard>): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'boards', boardId), patch as Record<string, unknown>);
}

export async function deleteBoard(uid: string, boardId: string): Promise<void> {
  // カード・エッジも一括削除
  const batch = writeBatch(db);

  const cardSnap = await getDocs(cardsCol(uid, boardId));
  cardSnap.docs.forEach(d => batch.delete(d.ref));

  const edgeSnap = await getDocs(edgesCol(uid, boardId));
  edgeSnap.docs.forEach(d => batch.delete(d.ref));

  batch.delete(doc(db, 'users', uid, 'boards', boardId));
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

export async function createCard(uid: string, boardId: string, card: Omit<Card, 'id'>): Promise<string> {
  const ref = await addDoc(cardsCol(uid, boardId), { ...card, _ts: serverTimestamp() });
  return ref.id;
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

export async function createEdge(uid: string, boardId: string, edge: Omit<Edge, 'id'>): Promise<string> {
  const ref = await addDoc(edgesCol(uid, boardId), edge);
  return ref.id;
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
