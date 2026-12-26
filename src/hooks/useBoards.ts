import { useState, useEffect, useCallback } from 'react';
import type { User } from 'firebase/auth';
import type { Board, BoardSettings, Card, Edge, BoardLocal } from '../types';
import type { BoardsApi } from './boardsApi';
import {
  fetchBoards, createBoard, updateBoard, deleteBoard, reorderBoards as persistBoardOrder,
  updateBoardSettings as persistBoardSettings,
  fetchCards, newCardId, createCard, createLinkedCard, updateCard, deleteCard, reorderCards,
  fetchEdges, newEdgeId, createEdge, deleteEdge, deleteEdgesForCard,
} from '../firebase/firestore';
import { recomputeDone } from '../utils/completion';
import { today } from '../utils/date';
import { isAdjacentCol, moveCardInList, nextOrder, orientEdge } from '../utils/cardOps';
import { DEFAULT_COLUMNS } from '../utils/sampleData';

/** 完了状態が変わったカード */
function doneDiff(before: Card[], after: Card[]) {
  return after.filter(c => {
    const b = before.find(x => x.id === c.id);
    return !b || b.done !== c.done || b.completedAt !== c.completedAt;
  });
}

/** 完了状態が変わったカードだけをFirestoreに書き込む（書き込み回数の節約） */
function persistDoneDiff(uid: string, boardId: string, before: Card[], after: Card[]) {
  const changed = doneDiff(before, after);
  return Promise.all(
    changed.map(c => updateCard(uid, boardId, c.id, { done: c.done, completedAt: c.completedAt })),
  );
}

export function useBoards(user: User | null): BoardsApi {
  const [boards, setBoards]                 = useState<Board[]>([]);
  const [currentBoardId, setCurrentBoardId] = useState<string | null>(null);
  const [cards, setCards]                   = useState<Card[]>([]);
  const [edges, setEdges]                   = useState<Edge[]>([]);
  const [loading, setLoading]               = useState(true);
  const [saving, setSaving]                 = useState(false);

  const uid = user?.uid ?? null;

  /** 保存中フラグを、失敗時も確実に戻しながら実行する */
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setSaving(true);
    try {
      return await fn();
    } finally {
      setSaving(false);
    }
  }, []);

  // ── ボード一覧の読み込み ──
  useEffect(() => {
    if (!uid) { setBoards([]); setCurrentBoardId(null); setLoading(false); return; }
    setLoading(true);
    fetchBoards(uid)
      .then(bs => {
        setBoards(bs);
        if (bs.length > 0) setCurrentBoardId(prev => prev ?? bs[0].id);
      })
      .catch(err => console.error('Failed to load boards:', err))
      .finally(() => setLoading(false));
  }, [uid]);

  // ── 選択ボードのカード・エッジの読み込み ──
  useEffect(() => {
    if (!uid || !currentBoardId) { setCards([]); setEdges([]); return; }
    setLoading(true);
    Promise.all([fetchCards(uid, currentBoardId), fetchEdges(uid, currentBoardId)])
      .then(([cs, es]) => { setCards(cs); setEdges(es); })
      .catch(err => console.error('Failed to load board:', err))
      .finally(() => setLoading(false));
  }, [uid, currentBoardId]);

  // ── ボード操作 ──
  const addBoard = useCallback(async (name: string) => {
    if (!uid) return;
    await run(async () => {
      // 削除で欠番が出ても重ならないよう、最大値 + 1 にする
      const order = boards.reduce((max, b) => Math.max(max, b.order), -1) + 1;
      const id = await createBoard(uid, name, order);
      setBoards(prev => [...prev, { id, name, columns: [...DEFAULT_COLUMNS], order, createdAt: today(), uid }]);
      setCurrentBoardId(id);
      setCards([]);
      setEdges([]);
    });
  }, [uid, boards, run]);

  const renameBoard = useCallback(async (boardId: string, name: string) => {
    if (!uid) return;
    setBoards(prev => prev.map(b => (b.id === boardId ? { ...b, name } : b)));
    await run(() => updateBoard(uid, boardId, { name }));
  }, [uid, run]);

  const removeBoard = useCallback(async (boardId: string) => {
    if (!uid) return;
    await run(async () => {
      await deleteBoard(uid, boardId);
      const next = boards.filter(b => b.id !== boardId);
      setBoards(next);
      if (currentBoardId === boardId) setCurrentBoardId(next[0]?.id ?? null);
    });
  }, [uid, boards, currentBoardId, run]);

  const reorderBoards = useCallback(async (orderedIds: string[]) => {
    if (!uid) return;
    const next = orderedIds
      .map(id => boards.find(b => b.id === id))
      .filter((b): b is Board => b !== undefined)
      .map((b, i) => ({ ...b, order: i }));
    if (next.length !== boards.length) return;
    setBoards(next);
    await run(() => persistBoardOrder(uid, next));
  }, [uid, boards, run]);

  const updateBoardSettings = useCallback(async (boardId: string, patch: Partial<BoardSettings>) => {
    if (!uid) return;
    setBoards(prev => prev.map(b => (b.id === boardId ? { ...b, settings: { ...b.settings, ...patch } } : b)));
    await run(() => persistBoardSettings(uid, boardId, patch));
  }, [uid, run]);

  const updateColumnNames = useCallback(async (columns: string[]) => {
    if (!uid || !currentBoardId) return;
    setBoards(prev => prev.map(b => (b.id === currentBoardId ? { ...b, columns } : b)));
    await run(() => updateBoard(uid, currentBoardId, { columns }));
  }, [uid, currentBoardId, run]);

  // ── カード操作 ──
  // 追加系は、IDを先に決めて画面へ反映してから書き込む（通信待ちで連続追加が詰まらないように）
  const addCard = useCallback(async (col: number, title: string) => {
    if (!uid || !currentBoardId) return;
    const card: Card = {
      id: newCardId(uid, currentBoardId), col, title,
      done: false, createdAt: today(), completedAt: null, order: nextOrder(cards),
    };
    setCards(prev => [...prev, card]);
    await run(() => createCard(uid, currentBoardId, card));
  }, [uid, currentBoardId, cards, run]);

  const addLinkedCard = useCallback(async (col: number, title: string, linkTo: string) => {
    if (!uid || !currentBoardId) return;
    const other = cards.find(c => c.id === linkTo);
    if (!other || !isAdjacentCol(other.col, col)) return;
    const card: Card = {
      id: newCardId(uid, currentBoardId), col, title,
      done: false, createdAt: today(), completedAt: null, order: nextOrder(cards),
    };
    const edge: Edge = { id: newEdgeId(uid, currentBoardId), ...orientEdge(card, other) };
    const newEdges = [...edges, edge];
    const newCards = recomputeDone([...cards, card], newEdges);
    setCards(newCards);
    setEdges(newEdges);
    await run(() => createLinkedCard(uid, currentBoardId, card, edge, doneDiff(cards, newCards)));
  }, [uid, currentBoardId, cards, edges, run]);

  const removeCard = useCallback(async (cardId: string) => {
    if (!uid || !currentBoardId) return;
    await run(async () => {
      const newEdges = edges.filter(e => e.src !== cardId && e.tgt !== cardId);
      const remaining = cards.filter(c => c.id !== cardId);
      const newCards = recomputeDone(remaining, newEdges);
      await deleteCard(uid, currentBoardId, cardId);
      await deleteEdgesForCard(uid, currentBoardId, cardId, edges);
      await persistDoneDiff(uid, currentBoardId, remaining, newCards);
      setCards(newCards);
      setEdges(newEdges);
    });
  }, [uid, currentBoardId, cards, edges, run]);

  const renameCard = useCallback(async (cardId: string, title: string) => {
    if (!uid || !currentBoardId) return;
    setCards(prev => prev.map(c => (c.id === cardId ? { ...c, title } : c)));
    await run(() => updateCard(uid, currentBoardId, cardId, { title }));
  }, [uid, currentBoardId, run]);

  const toggleCardDone = useCallback(async (cardId: string) => {
    if (!uid || !currentBoardId) return;
    const card = cards.find(c => c.id === cardId);
    if (!card || edges.some(e => e.src === cardId)) return; // 接続先のあるカードは自動判定のみ
    await run(async () => {
      const toggled = cards.map(c =>
        c.id === cardId ? { ...c, done: !c.done, completedAt: !c.done ? today() : null } : c,
      );
      const newCards = recomputeDone(toggled, edges);
      setCards(newCards);
      await persistDoneDiff(uid, currentBoardId, cards, newCards);
    });
  }, [uid, currentBoardId, cards, edges, run]);

  const moveCard = useCallback(async (cardId: string, toCol: number, beforeId: string | null) => {
    if (!uid || !currentBoardId) return;
    await run(async () => {
      const newCards = recomputeDone(moveCardInList(cards, cardId, toCol, beforeId), edges);
      setCards(newCards);
      await reorderCards(uid, currentBoardId, newCards);
      await persistDoneDiff(uid, currentBoardId, cards, newCards);
    });
  }, [uid, currentBoardId, cards, edges, run]);

  // ── 接続線 ──
  const addEdge = useCallback(async (src: string, tgt: string) => {
    if (!uid || !currentBoardId) return false;
    if (edges.some(e => e.src === src && e.tgt === tgt)) return false;
    const a = cards.find(c => c.id === src);
    const b = cards.find(c => c.id === tgt);
    if (!a || !b || !isAdjacentCol(a.col, b.col)) return false;
    const edge: Edge = { id: newEdgeId(uid, currentBoardId), src, tgt };
    const newEdges = [...edges, edge];
    const newCards = recomputeDone(cards, newEdges);
    setEdges(newEdges);
    setCards(newCards);
    await run(async () => {
      await createEdge(uid, currentBoardId, edge);
      await persistDoneDiff(uid, currentBoardId, cards, newCards);
    });
    return true;
  }, [uid, currentBoardId, edges, cards, run]);

  const removeEdge = useCallback(async (edgeId: string) => {
    if (!uid || !currentBoardId) return;
    await run(async () => {
      const newEdges = edges.filter(e => e.id !== edgeId);
      const newCards = recomputeDone(cards, newEdges);
      setEdges(newEdges);
      setCards(newCards);
      await deleteEdge(uid, currentBoardId, edgeId);
      await persistDoneDiff(uid, currentBoardId, cards, newCards);
    });
  }, [uid, currentBoardId, edges, cards, run]);

  // ── 現在のボード（カード・エッジを合成） ──
  const base = boards.find(b => b.id === currentBoardId);
  const currentBoard: BoardLocal | null = base ? { ...base, cards, edges } : null;

  return {
    boards, currentBoard, currentBoardId, setCurrentBoardId,
    loading, saving,
    addBoard, renameBoard, removeBoard, reorderBoards, updateBoardSettings, updateColumnNames,
    addCard, addLinkedCard, removeCard, renameCard, toggleCardDone, moveCard,
    addEdge, removeEdge,
  };
}
