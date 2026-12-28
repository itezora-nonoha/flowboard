import { useCallback, useEffect, useState } from 'react';
import type { BoardLocal, BoardSettings, Card, Edge } from '../types';
import type { BoardsApi } from './boardsApi';
import { recomputeDone } from '../utils/completion';
import { today } from '../utils/date';
import { isAdjacentCol, moveCardInList, nextOrder, orientEdge } from '../utils/cardOps';
import { createSampleBoards } from '../utils/sampleData';

/**
 * デモモード用: Firebaseを使わず、データをこのブラウザのlocalStorageに保存する。
 * Firebase未設定のとき（GitHub Pagesのサンプル公開など）に使われる。
 */

const STORAGE_KEY = 'flowboard-demo-v1';

interface Store {
  boards: BoardLocal[];
  currentBoardId: string | null;
}

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function seed(): Store {
  const boards = createSampleBoards();
  return { boards, currentBoardId: boards[0].id };
}

function isValidStore(v: unknown): v is Store {
  if (!v || typeof v !== 'object') return false;
  const s = v as Partial<Store>;
  return Array.isArray(s.boards) && s.boards.every(
    b => b && Array.isArray(b.columns) && Array.isArray(b.cards) && Array.isArray(b.edges),
  );
}

function load(): Store {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidStore(parsed)) return parsed;
    }
  } catch {
    // 読み込みに失敗したらサンプルから始める
  }
  return seed();
}

export function useLocalBoards(): BoardsApi & { reset: () => void } {
  const [store, setStore] = useState<Store>(load);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // 保存できない環境（容量超過・プライベートモード等）でもメモリ上では動かす
    }
  }, [store]);

  const currentBoard = store.boards.find(b => b.id === store.currentBoardId) ?? null;

  const updateCurrent = useCallback((fn: (b: BoardLocal) => BoardLocal) => {
    setStore(prev => ({
      ...prev,
      boards: prev.boards.map(b => (b.id === prev.currentBoardId ? fn(b) : b)),
    }));
  }, []);

  const setCurrentBoardId = useCallback((id: string) => {
    setStore(prev => ({ ...prev, currentBoardId: id }));
  }, []);

  // ── ボード ──
  const addBoard = useCallback(async (name: string, columns: readonly string[]) => {
    const id = newId();
    setStore(prev => ({
      boards: [...prev.boards, {
        id, uid: 'demo', name, columns: [...columns],
        order: prev.boards.reduce((max, b) => Math.max(max, b.order), -1) + 1,
        createdAt: today(), cards: [], edges: [],
      }],
      currentBoardId: id,
    }));
  }, []);

  const renameBoard = useCallback(async (boardId: string, name: string) => {
    setStore(prev => ({
      ...prev,
      boards: prev.boards.map(b => (b.id === boardId ? { ...b, name } : b)),
    }));
  }, []);

  const removeBoard = useCallback(async (boardId: string) => {
    setStore(prev => {
      const boards = prev.boards.filter(b => b.id !== boardId);
      return {
        boards,
        currentBoardId: prev.currentBoardId === boardId ? (boards[0]?.id ?? null) : prev.currentBoardId,
      };
    });
  }, []);

  const reorderBoards = useCallback(async (orderedIds: string[]) => {
    setStore(prev => {
      const boards = orderedIds
        .map(id => prev.boards.find(b => b.id === id))
        .filter((b): b is BoardLocal => b !== undefined)
        .map((b, i) => ({ ...b, order: i }));
      return boards.length === prev.boards.length ? { ...prev, boards } : prev;
    });
  }, []);

  const updateBoardSettings = useCallback(async (boardId: string, patch: Partial<BoardSettings>) => {
    setStore(prev => ({
      ...prev,
      boards: prev.boards.map(b => (b.id === boardId ? { ...b, settings: { ...b.settings, ...patch } } : b)),
    }));
  }, []);

  const updateColumnNames = useCallback(async (columns: string[]) => {
    updateCurrent(b => ({ ...b, columns }));
  }, [updateCurrent]);

  // ── カード ──
  const addCard = useCallback(async (col: number, title: string) => {
    updateCurrent(b => ({
      ...b,
      cards: [...b.cards, {
        id: newId(), col, title, order: nextOrder(b.cards),
        done: false, createdAt: today(), completedAt: null,
      }],
    }));
  }, [updateCurrent]);

  const addLinkedCard = useCallback(async (col: number, title: string, linkTo: string) => {
    updateCurrent(b => {
      const other = b.cards.find(c => c.id === linkTo);
      if (!other || !isAdjacentCol(other.col, col)) return b;
      const card = {
        id: newId(), col, title, order: nextOrder(b.cards),
        done: false, createdAt: today(), completedAt: null,
      };
      const edges = [...b.edges, { id: newId(), ...orientEdge(card, other) }];
      return { ...b, edges, cards: recomputeDone([...b.cards, card], edges) };
    });
  }, [updateCurrent]);

  const removeCard = useCallback(async (cardId: string) => {
    updateCurrent(b => {
      const edges = b.edges.filter(e => e.src !== cardId && e.tgt !== cardId);
      return { ...b, edges, cards: recomputeDone(b.cards.filter(c => c.id !== cardId), edges) };
    });
  }, [updateCurrent]);

  const renameCard = useCallback(async (cardId: string, title: string) => {
    updateCurrent(b => ({ ...b, cards: b.cards.map(c => (c.id === cardId ? { ...c, title } : c)) }));
  }, [updateCurrent]);

  const toggleCardDone = useCallback(async (cardId: string) => {
    updateCurrent(b => {
      if (b.edges.some(e => e.src === cardId)) return b; // 接続先のあるカードは自動判定のみ
      const cards = b.cards.map(c =>
        c.id === cardId ? { ...c, done: !c.done, completedAt: !c.done ? today() : null } : c,
      );
      return { ...b, cards: recomputeDone(cards, b.edges) };
    });
  }, [updateCurrent]);

  const moveCard = useCallback(async (cardId: string, toCol: number, beforeId: string | null) => {
    updateCurrent(b => ({
      ...b,
      cards: recomputeDone(moveCardInList(b.cards, cardId, toCol, beforeId), b.edges),
    }));
  }, [updateCurrent]);

  // ── 接続線 ──
  const addEdge = useCallback(async (src: string, tgt: string) => {
    if (!currentBoard) return false;
    const linkable = (cards: Card[], edges: Edge[]) => {
      if (edges.some(e => e.src === src && e.tgt === tgt)) return false;
      const a = cards.find(c => c.id === src);
      const b = cards.find(c => c.id === tgt);
      return !!a && !!b && isAdjacentCol(a.col, b.col);
    };
    if (!linkable(currentBoard.cards, currentBoard.edges)) return false;
    updateCurrent(b => {
      if (!linkable(b.cards, b.edges)) return b;
      const edges = [...b.edges, { id: newId(), src, tgt }];
      return { ...b, edges, cards: recomputeDone(b.cards, edges) };
    });
    return true;
  }, [currentBoard, updateCurrent]);

  const removeEdge = useCallback(async (edgeId: string) => {
    updateCurrent(b => {
      const edges = b.edges.filter(e => e.id !== edgeId);
      return { ...b, edges, cards: recomputeDone(b.cards, edges) };
    });
  }, [updateCurrent]);

  const reset = useCallback(() => setStore(seed()), []);

  return {
    boards: store.boards, currentBoard, currentBoardId: store.currentBoardId,
    setCurrentBoardId, loading: false, saving: false,
    addBoard, renameBoard, removeBoard, reorderBoards, updateBoardSettings, updateColumnNames,
    addCard, addLinkedCard, removeCard, renameCard, toggleCardDone, moveCard,
    addEdge, removeEdge, reset,
  };
}
