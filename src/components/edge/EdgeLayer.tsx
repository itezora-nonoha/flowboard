import { useEffect, useRef } from 'react';
import type { Card, Edge } from '../../types';

interface DragLine {
  sx: number; sy: number;
  ex: number; ey: number;
}

interface Props {
  cards: Card[];
  edges: Edge[];
  dragLine: DragLine | null;
  /** カーソルを当てているカード。このカードにつながる線を色付けする（なければ null） */
  highlightCardId: string | null;
  boardWrapRef: React.RefObject<HTMLDivElement | null>;
  boardRef: React.RefObject<HTMLDivElement | null>;
  onDeleteEdge: (edgeId: string) => void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const COLOR_ACTIVE = '#7c6fcd';
const COLOR_DONE   = '#34b36a';
const COLOR_DELETE = '#e05252';
const COLOR_HIGHLIGHT = '#f08c2e';

function cubicPath(x1: number, y1: number, x2: number, y2: number) {
  const cx = Math.max(40, Math.abs(x2 - x1) * 0.55);
  return `M${x1},${y1} C${x1 + cx},${y1} ${x2 - cx},${y2} ${x2},${y2}`;
}

/** ガイド丸の中心を、スクロール領域内の座標で返す */
function getPortCenter(
  boardEl: HTMLDivElement,
  wrapEl: HTMLDivElement,
  cardId: string,
  side: 'left' | 'right',
): { x: number; y: number } | null {
  const el = boardEl.querySelector<HTMLElement>(`[data-card-id="${cardId}"][data-side="${side}"]`);
  if (!el) return null;
  const r  = el.getBoundingClientRect();
  const wr = wrapEl.getBoundingClientRect();
  return {
    x: r.left + r.width  / 2 - wr.left + wrapEl.scrollLeft,
    y: r.top  + r.height / 2 - wr.top  + wrapEl.scrollTop,
  };
}

function moveTip(e: MouseEvent, tip: HTMLElement) {
  tip.style.left = `${e.clientX + 12}px`;
  tip.style.top  = `${e.clientY - 28}px`;
}

/**
 * 接続線の描画。
 *  - edgesSvg   : 確定した線。カードの「背面」に置く（ガイド丸が線に隠れて掴めなくなるのを防ぐ）
 *  - previewSvg : ドラッグ中の点線。操作しやすいよう「前面」に置く（クリックは透過）
 */
export function EdgeLayer({ cards, edges, dragLine, highlightCardId, boardWrapRef, boardRef, onDeleteEdge }: Props) {
  const edgesSvgRef   = useRef<SVGSVGElement>(null);
  const previewSvgRef = useRef<SVGSVGElement>(null);
  const tipRef        = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const edgesSvg   = edgesSvgRef.current;
    const previewSvg = previewSvgRef.current;
    const wrap  = boardWrapRef.current;
    const board = boardRef.current;
    const tip   = tipRef.current;
    if (!edgesSvg || !previewSvg || !wrap || !board) return;

    // SVGの大きさをボード全体に合わせる（スクロール領域の外側に頼らない）
    const w = `${board.offsetLeft + board.offsetWidth}px`;
    const h = `${board.offsetTop + board.offsetHeight}px`;
    [edgesSvg, previewSvg].forEach(s => { s.style.width = w; s.style.height = h; });

    edgesSvg.replaceChildren();
    previewSvg.replaceChildren();

    // カーソルを当てたカードにつながる線は、ほかの線に隠れないよう後から（前面に）描く
    const isHighlighted = (edge: Edge) =>
      highlightCardId !== null && (edge.src === highlightCardId || edge.tgt === highlightCardId);
    const ordered = [...edges.filter(e => !isHighlighted(e)), ...edges.filter(isHighlighted)];

    ordered.forEach(edge => {
      const srcCard = cards.find(c => c.id === edge.src);
      const tgtCard = cards.find(c => c.id === edge.tgt);
      if (!srcCard || !tgtCard) return;

      const p1 = getPortCenter(board, wrap, edge.src, 'right');
      const p2 = getPortCenter(board, wrap, edge.tgt, 'left');
      if (!p1 || !p2) return;

      const d      = cubicPath(p1.x, p1.y, p2.x, p2.y);
      const isDone = srcCard.done && tgtCard.done;
      const highlighted = isHighlighted(edge);
      const baseColor   = highlighted ? COLOR_HIGHLIGHT : isDone ? COLOR_DONE : COLOR_ACTIVE;
      const baseOpacity = highlighted ? '1' : isDone ? '0.45' : '0.6';
      const baseWidth   = highlighted ? '3' : '2';

      // 見た目の線
      const vis = document.createElementNS(SVG_NS, 'path');
      vis.setAttribute('d', d);
      vis.setAttribute('fill', 'none');
      vis.setAttribute('stroke', baseColor);
      vis.setAttribute('stroke-width', baseWidth);
      vis.setAttribute('stroke-linecap', 'round');
      vis.setAttribute('opacity', baseOpacity);
      vis.style.pointerEvents = 'none';

      // 当たり判定用の太い透明線（クリックで削除）
      const hit = document.createElementNS(SVG_NS, 'path');
      hit.setAttribute('d', d);
      hit.setAttribute('fill', 'none');
      hit.setAttribute('stroke', 'transparent');
      hit.setAttribute('stroke-width', '18');
      hit.style.cursor = 'pointer';
      hit.style.pointerEvents = 'stroke';

      hit.addEventListener('mouseenter', (e) => {
        vis.setAttribute('stroke', COLOR_DELETE);
        vis.setAttribute('opacity', '1');
        if (tip) { tip.style.display = 'block'; moveTip(e, tip); }
      });
      hit.addEventListener('mousemove', (e) => { if (tip) moveTip(e, tip); });
      hit.addEventListener('mouseleave', () => {
        vis.setAttribute('stroke', baseColor);
        vis.setAttribute('opacity', baseOpacity);
        if (tip) tip.style.display = 'none';
      });
      hit.addEventListener('click', () => {
        if (tip) tip.style.display = 'none';
        onDeleteEdge(edge.id);
      });

      edgesSvg.appendChild(vis);
      edgesSvg.appendChild(hit);
    });

    // ドラッグ中のプレビュー
    if (dragLine) {
      const preview = document.createElementNS(SVG_NS, 'path');
      preview.setAttribute('d', cubicPath(dragLine.sx, dragLine.sy, dragLine.ex, dragLine.ey));
      preview.setAttribute('fill', 'none');
      preview.setAttribute('stroke', COLOR_ACTIVE);
      preview.setAttribute('stroke-width', '2');
      preview.setAttribute('stroke-dasharray', '6 4');
      preview.setAttribute('opacity', '0.7');
      previewSvg.appendChild(preview);
    }
  });

  const layerStyle: React.CSSProperties = { position: 'absolute', top: 0, left: 0, overflow: 'visible' };

  return (
    <>
      {/* 確定した線: DOM順でボードより前に置くので、カードの背面になる */}
      <svg ref={edgesSvgRef} style={layerStyle} />
      {/* ドラッグ中の点線: 前面。ポインタ操作は透過 */}
      <svg ref={previewSvgRef} style={{ ...layerStyle, pointerEvents: 'none', zIndex: 10 }} />
      <div
        ref={tipRef}
        style={{
          position: 'fixed', display: 'none', zIndex: 200, pointerEvents: 'none',
          background: COLOR_DELETE, color: '#fff', fontSize: '11px',
          borderRadius: '5px', padding: '3px 8px', boxShadow: '0 2px 6px rgba(0,0,0,.15)',
        }}
      >
        クリックで削除
      </div>
    </>
  );
}
