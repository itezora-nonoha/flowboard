import { useEffect, useRef } from 'react';

/*
 * 端末・ブラウザの「戻る」操作を、アプリの中の「一つ前の状態に戻る」に使う仕組み。
 *
 * アプリはページを移動しないため、そのままでは「戻る」でサイトの外へ出てしまう。
 * そこで、戻せる状態（ダイアログを開いた・列を移動した、など）ができるたびに
 * 見えない履歴（history.pushState）を 1 つ積み、「戻る」で取り出されたら（popstate）
 * その状態を元に戻す処理を呼ぶ。後から積んだものほど先に戻る（ダイアログ → 掘り下げ → 列 → ボード）。
 *
 * 履歴の一番下には「番兵」を 1 つ積んでおく。番兵まで戻った（戻すものがない）ときは
 * 「もう一度戻ると終了します」と知らせ、続けてもう一度戻るとサイトを離れる。
 *
 * 注意：Android の Chrome などは、ユーザーが画面に触れずに積んだ履歴を「戻る」のときに飛ばす。
 * そのため番兵は、最初に画面に触れた・キーを押した時点で積む（触れる前に戻ると、そのまま終了する）。
 */

/** history.state に入れる、この仕組みの履歴の深さ（ページを開いたときの履歴が 0） */
const STATE_KEY = 'flowboardBackDepth';
/** 「もう一度戻ると終了します」の受付時間（トーストの表示時間と同じ） */
const EXIT_WINDOW_MS = 2400;

interface Entry {
  id: number;
  onBack: () => void;
  /** 「戻る」で取り出された（持ち主の一覧から外す） */
  onPopped: () => void;
  /** 戻るより先に画面の操作で閉じられた。履歴の一番上に来たら取り除く */
  dead: boolean;
}

function depthOf(state: unknown): number {
  const value = (state as Record<string, unknown> | null)?.[STATE_KEY];
  return typeof value === 'number' ? value : 0;
}

class BackNavigation {
  private entries: Entry[] = [];
  private guard = false;
  /** 番兵の下の履歴の深さ（再読み込みしたときは 0 でないことがある） */
  private base = 0;
  /** 「もう一度戻ると終了します」を表示中 */
  private armed = false;
  private armTimer: number | undefined;
  private nextId = 1;
  private flushScheduled = false;
  private started = false;
  private notifyExit: (() => void) | null = null;

  start(notifyExit: () => void) {
    this.notifyExit = notifyExit;
    if (this.started) return;
    this.started = true;
    this.base = depthOf(window.history.state);
    window.addEventListener('popstate', this.handlePopState);
    // 「戻る」で飛ばされないよう、ユーザーの操作の直後に番兵を積む
    window.addEventListener('pointerup', this.ensureGuard, true);
    window.addEventListener('keydown', this.ensureGuard, true);
  }

  stop() {
    this.notifyExit = null;
    if (!this.started) return;
    this.started = false;
    window.removeEventListener('popstate', this.handlePopState);
    window.removeEventListener('pointerup', this.ensureGuard, true);
    window.removeEventListener('keydown', this.ensureGuard, true);
  }

  /** 戻せる状態を 1 つ積む。戻る操作で取り出されたら onBack を呼ぶ */
  push(onBack: () => void, onPopped: () => void): number {
    this.ensureGuard();
    const id = this.nextId++;
    const top = this.entries[this.entries.length - 1];
    if (top?.dead) {
      // 画面の操作で閉じたばかりの履歴が残っていれば、それを使い回す（履歴を増やさない）
      Object.assign(top, { id, onBack, onPopped, dead: false });
    } else {
      this.entries.push({ id, onBack, onPopped, dead: false });
      this.pushHistory();
    }
    return id;
  }

  /** 画面の操作で閉じたなど、戻る操作を使わずに状態がなくなったときに呼ぶ */
  remove(id: number) {
    const entry = this.entries.find(e => e.id === id);
    if (!entry) return;
    entry.dead = true;
    this.scheduleFlush();
  }

  private depth() {
    return this.base + (this.guard ? 1 : 0) + this.entries.length;
  }

  private pushHistory() {
    window.history.pushState({ [STATE_KEY]: this.depth() }, '');
  }

  private ensureGuard = () => {
    if (this.guard) return;
    this.disarm();
    this.guard = true;
    this.pushHistory();
  };

  private disarm() {
    this.armed = false;
    window.clearTimeout(this.armTimer);
  }

  private scheduleFlush() {
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    // 同じ描画の中で閉じる・開くが続いたとき（列の移動でメニューが閉じる、など）は使い回せるよう、少し待つ
    queueMicrotask(() => {
      this.flushScheduled = false;
      this.flush();
    });
  }

  /** 一番上に溜まった「閉じられた履歴」を取り除く */
  private flush() {
    let n = 0;
    while (n < this.entries.length && this.entries[this.entries.length - 1 - n].dead) n++;
    if (n === 0) return;
    this.entries.length -= n;
    // ここで戻った分の popstate は、深さが期待どおりなので何もしない
    window.history.go(-n);
  }

  private handlePopState = (e: PopStateEvent) => {
    const d = depthOf(e.state);
    const expected = this.depth();
    if (d === expected) return;          // flush で自分から戻った分
    if (d > expected) {                  // 「進む」で番兵より上に来た：元の位置へ戻す
      window.history.go(expected - d);
      return;
    }

    let steps = expected - d;
    let exited = false;
    while (steps > 0) {
      const entry = this.entries.pop();
      if (entry) {
        entry.onPopped();
        if (!entry.dead) entry.onBack();
      } else if (this.guard) {
        this.guard = false;
        exited = true;
      } else {
        // 再読み込み前に積んだ履歴（番兵の下）まで戻った
        exited = true;
        break;
      }
      steps--;
    }

    if (exited) this.handleExit(d);
    else this.scheduleFlush();
  };

  /** 戻すものがないときの「戻る」：1 回目は知らせ、受付時間内にもう一度戻るとサイトを離れる */
  private handleExit(d: number) {
    if (this.armed) {
      // 再読み込み前の履歴が残っていると、もう一度戻ってもまだこのページにいる。まとめて戻って離れる
      this.disarm();
      window.history.go(-(d + 1));
      return;
    }
    this.base = d;
    this.armed = true;
    window.clearTimeout(this.armTimer);
    this.armTimer = window.setTimeout(() => { this.armed = false; }, EXIT_WINDOW_MS);
    this.notifyExit?.();
  }
}

export const backNavigation = new BackNavigation();

/**
 * 戻る操作で元に戻せる状態を登録する。
 * @param depth 積んでおく履歴の数（0 なら登録しない）。開いている・閉じているだけなら 0 か 1。
 *              掘り下げの経路のように段階があるものは段の数を渡す
 * @param onBack 戻る操作で 1 段戻されたときに呼ぶ。この中で depth を 1 減らす
 */
export function useBackHandler(depth: number, onBack: () => void) {
  const onBackRef = useRef(onBack);
  useEffect(() => { onBackRef.current = onBack; });
  const idsRef = useRef<number[]>([]);

  useEffect(() => {
    const ids = idsRef.current;
    while (ids.length < depth) {
      const id: number = backNavigation.push(
        () => onBackRef.current(),
        () => { const i = ids.indexOf(id); if (i >= 0) ids.splice(i, 1); },
      );
      ids.push(id);
    }
    while (ids.length > depth) backNavigation.remove(ids.pop()!);
  }, [depth]);

  // 画面から消えたら、積んでいた履歴を取り除く
  useEffect(() => {
    const ids = idsRef.current;
    return () => {
      while (ids.length > 0) backNavigation.remove(ids.pop()!);
    };
  }, []);
}
