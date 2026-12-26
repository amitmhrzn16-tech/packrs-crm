/**
 * A board whose cards are dragged between columns, by pointer, by its handle on a touch screen, or with the arrow keys.
 *
 * From PrequelUI Animate's Kanban Board (MIT, https://prequeluianimate.terravidhal.me), by way of 21st.dev.
 * Changed for tickets: plain JSX with this system's colours; a column is a step or a person, and what a drop
 * does is the page's to decide; cards open when pressed; inside a column the page's own order stands.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { GripVertical } from 'lucide-react';

const EDGE = 56;

/**
 * columns: [{ id, title, dot, note }], cards: [{ id, columnId, title }]
 * onMove(card, columnId) runs after a drop in another column. The board never moves a card by itself: the page
 * gives the cards back in their new place, so one that was refused goes home.
 */
export default function KanbanBoard({ columns, cards, children, onMove, onOpen, canMove = true, label }) {
  const reduce = useReducedMotion();
  const hint = useId();
  const root = useRef(null);
  const rail = useRef(null);
  const columnEls = useRef({});
  const cardEls = useRef({});
  const pending = useRef(null);
  const [drag, setDrag] = useState(null);
  const live = useRef(null);
  const [said, setSaid] = useState('');

  const grouped = useMemo(() => {
    const map = Object.fromEntries(columns.map((c) => [c.id, []]));
    cards.forEach((c) => map[c.columnId]?.push(c));
    return map;
  }, [columns, cards]);
  const titleOf = (id) => columns.find((c) => c.id === id)?.title ?? id;
  const put = (d) => { live.current = d; setDrag(d); };

  function under(x) {
    let best = null;
    let far = Infinity;
    columns.forEach(({ id }) => {
      const r = columnEls.current[id]?.getBoundingClientRect();
      if (!r) return;
      const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (d < far) { far = d; best = id; }
    });
    return best;
  }

  function move(card, columnId) {
    if (columnId === card.columnId) return;
    setSaid(`${card.title}: ${titleOf(columnId)}.`);
    onMove(card, columnId);
  }

  function stop(words) {
    pending.current = null;
    if (live.current && words) setSaid(words);
    put(null);
  }

  // Escape lets go, and holding a card at an edge moves the board along.
  const dragging = Boolean(drag);
  useEffect(() => {
    if (!dragging) return undefined;
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); stop('Left where it was.'); } };
    window.addEventListener('keydown', key);
    let frame = 0;
    const along = () => {
      const r = rail.current?.getBoundingClientRect();
      const d = live.current;
      if (r && d) {
        const by = d.x < r.left + EDGE ? -12 : d.x > r.right - EDGE ? 12 : 0;
        if (by) {
          rail.current.scrollLeft += by;
          const over = under(d.x);
          if (over !== d.over) put({ ...d, over });
        }
      }
      frame = requestAnimationFrame(along);
    };
    frame = requestAnimationFrame(along);
    return () => { window.removeEventListener('keydown', key); cancelAnimationFrame(frame); };
  }, [dragging]); // eslint-disable-line react-hooks/exhaustive-deps

  function down(e, card) {
    if (e.button !== 0) return;
    const grip = e.target.closest?.('[data-grip]');
    // A finger on a card scrolls the page or opens the card. Only the handle drags.
    const drags = canMove && (e.pointerType !== 'touch' || Boolean(grip));
    pending.current = { id: card.id, pointer: e.pointerId, x: e.clientX, y: e.clientY, rect: e.currentTarget.getBoundingClientRect(), drags };
    if (drags) { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* it still drags */ } }
  }

  function over(e, card) {
    const p = pending.current;
    if (!p?.drags || p.pointer !== e.pointerId) return;
    if (!live.current && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
    e.preventDefault();
    put({ id: card.id, x: e.clientX, y: e.clientY, dx: p.x - p.rect.left, dy: p.y - p.rect.top, width: p.rect.width, over: under(e.clientX) });
  }

  function up(e, card) {
    const p = pending.current;
    const d = live.current;
    if (d) {
      const r = root.current.getBoundingClientRect();
      const inside = e.clientX >= r.left - 24 && e.clientX <= r.right + 24 && e.clientY >= r.top - 24 && e.clientY <= r.bottom + 24;
      stop(inside ? '' : 'Left where it was.');
      if (inside && d.over) move(card, d.over);
      return;
    }
    pending.current = null;
    if (p?.id === card.id && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) onOpen(card);
  }

  function key(e, card) {
    if (e.target !== e.currentTarget) return;
    const at = columns.findIndex((c) => c.id === card.columnId);
    const to = canMove && (e.key === 'ArrowLeft' ? columns[at - 1] : e.key === 'ArrowRight' ? columns[at + 1] : null);
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(card); }
    if (!to) return;
    e.preventDefault();
    move(card, to.id);
    requestAnimationFrame(() => requestAnimationFrame(() => cardEls.current[card.id]?.focus()));
  }

  const held = drag && cards.find((c) => c.id === drag.id);

  return (
    <div ref={root} className={drag ? 'select-none' : ''}>
      <p id={hint} className="sr-only">Press Enter to open a card.{canMove ? ' Press the left or right arrow key to move it to the next column.' : ''}</p>
      <div ref={rail} role="group" aria-label={label} className="flex snap-x gap-3 overflow-x-auto overscroll-x-contain px-4 pb-4 sm:px-8 lg:snap-none">
        {columns.map((column) => {
          const mine = grouped[column.id];
          const target = drag && drag.over === column.id && held?.columnId !== column.id;
          return (
            <section key={column.id} ref={(el) => { columnEls.current[column.id] = el; }} aria-label={`${column.title}, ${mine.length}`}
              className={`flex w-[min(290px,82vw)] shrink-0 snap-center flex-col rounded-2xl border p-2 transition-colors ${target ? 'border-press bg-sun-pale dark:bg-slate-100' : 'border-slate-200 bg-slate-50'}`}>
              <header className="flex min-h-[40px] items-center gap-2 px-2">
                <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${column.dot}`} />
                <h2 className="min-w-0 truncate font-semibold">{column.title}</h2>
                <span className="soft ml-auto text-sm">{column.note ?? mine.length}</span>
              </header>
              <div className="flex min-h-[96px] grow flex-col gap-2">
                {mine.map((card) => (
                  <motion.div key={card.id} ref={(el) => { cardEls.current[card.id] = el; }} layout={reduce ? false : 'position'}
                    initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 36 }}
                    role="button" tabIndex={0} aria-roledescription={canMove ? 'card that can be moved' : undefined} aria-describedby={hint} aria-label={`${card.title}. ${column.title}.`}
                    onPointerDown={(e) => down(e, card)} onPointerMove={(e) => over(e, card)} onPointerUp={(e) => up(e, card)} onPointerCancel={() => stop('Left where it was.')} onKeyDown={(e) => key(e, card)} onClick={(e) => e.detail === 0 && onOpen(card)}
                    className={`relative rounded-xl border border-slate-200 bg-surface p-3 text-left hover:border-slate-400 ${canMove ? 'cursor-grab' : 'cursor-pointer'} ${drag?.id === card.id ? 'opacity-30' : ''}`}>
                    {canMove && <span data-grip aria-hidden="true" className="absolute right-0 top-0 grid h-11 w-11 touch-none place-items-center text-slate-400"><GripVertical size={17} /></span>}
                    {children(card)}
                  </motion.div>
                ))}
                {mine.length === 0 && <p className="soft grid min-h-[96px] grow place-items-center rounded-xl border border-dashed border-slate-300 px-3 text-center text-sm">{canMove ? 'Drop a ticket here' : 'Nothing here'}</p>}
              </div>
            </section>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
      {held && (
        <div className="pointer-events-none fixed z-50" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.width }}>
          <motion.div initial={false} animate={reduce ? {} : { rotate: -1.5, scale: 1.02 }} className="rounded-xl border border-press bg-surface p-3 text-left shadow-2xl">{children(held)}</motion.div>
        </div>
      )}
    </div>
  );
}
