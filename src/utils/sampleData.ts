import type { BoardLocal, Card, Edge } from '../types';
import { daysAgo } from './date';
import { COLUMN_TEMPLATES, DEFAULT_COLUMNS } from './columnTemplates';


type CardSeed = [key: string, col: number, title: string, daysAgo: number];
type EdgeSeed = [srcKey: string, tgtKey: string];

function build(
  id: string,
  name: string,
  columns: readonly string[],
  order: number,
  cardSeeds: CardSeed[],
  edgeSeeds: EdgeSeed[],
): BoardLocal {
  const cards: Card[] = cardSeeds.map(([key, col, title, ago], i) => ({
    id: `${id}-${key}`, col, title, order: i,
    done: false, createdAt: daysAgo(ago), completedAt: null,
  }));
  const edges: Edge[] = edgeSeeds.map(([s, t], i) => ({
    id: `${id}-e${i + 1}`, src: `${id}-${s}`, tgt: `${id}-${t}`,
  }));
  return { id, uid: 'demo', name, columns: [...columns], order, createdAt: daysAgo(10), cards, edges };
}

/** 「ドキュメントづくり」テンプレートの列名 */
function documentColumns(): readonly string[] {
  return COLUMN_TEMPLATES.find(t => t.id === 'document')?.columns ?? DEFAULT_COLUMNS;
}

/** デモモード用のサンプルボード */
export function createSampleBoards(): BoardLocal[] {
  return [
    build('sample-avatar', 'アバターづくり', DEFAULT_COLUMNS, 0, [
      ['a1', 0, 'アバターの不具合を直す', 9],
      ['a2', 0, '1つのアバターに複数の衣装を持たせたときのプレビューがおかしくなるのを解消する', 9],
      ['a3', 0, '新しく買った衣装を適用する', 8],
      ['b1', 1, 'ラジアルメニューで有効・無効を切り替えられないオブジェクトを直すか、アバター上から削除する', 8],
      ['b2', 1, 'メッシュが上手くかみ合っていない部分を修正する', 7],
      ['b3', 1, 'アバタープレビューについて知識を深め、対処法を調査する', 7],
      ['b4', 1, 'データをダウンロードし、Unity上で新しい衣装を適用する', 6],
      ['c1', 2, '修正後のアバターをアップロードする', 6],
    ], [
      ['a1', 'b1'], ['a1', 'b2'], ['a2', 'b3'], ['a3', 'b4'],
      ['b1', 'c1'], ['b2', 'c1'], ['b3', 'c1'], ['b4', 'c1'],
    ]),
    build('sample-requirements', '要件定義書づくり', documentColumns(), 1, [
      ['a1', 0, '認証方式を決める', 5],
      ['a2', 0, 'データの保存先を決める', 5],
      ['b1', 1, '認証フロー図を描く', 4],
      ['b2', 1, 'データ構造を書き出す', 4],
      ['b3', 1, '画面ごとの操作を文章にする', 3],
      ['c1', 2, '要件定義書 v1 にまとめる', 3],
    ], [
      ['a1', 'b1'], ['a2', 'b2'], ['a2', 'b3'],
      ['b1', 'c1'], ['b2', 'c1'], ['b3', 'c1'],
    ]),
  ];
}
