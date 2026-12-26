import { useEffect, useRef, useState } from 'react';

let open = null;
/** Asks before something that can't be undone: `if (await ask('Delete it?', 'Delete')) ...` */
export const ask = (words, yes = 'Delete', no = 'Keep it') => new Promise((done) => (open ? open({ words, yes, no, done }) : done(false)));

export default function Ask() {
  const [q, setQ] = useState(null);
  const box = useRef(null);
  useEffect(() => { open = setQ; return () => { open = null; }; }, []);
  useEffect(() => { if (q) box.current?.showModal(); }, [q]);
  if (!q) return null;
  const answer = (yes) => { q.done(yes); setQ(null); };
  return (
    <dialog ref={box} onCancel={() => answer(false)} aria-label={q.words} className="w-[min(420px,calc(100%-2rem))] rounded-2xl border border-slate-200 bg-surface p-6 text-slate-900 backdrop:bg-ink/60">
      <p className="text-lg font-semibold">{q.words}</p>
      <div className="mt-5 flex justify-end gap-2.5">
        <button type="button" className="btn" onClick={() => answer(false)}>{q.no}</button>
        <button type="button" className={q.yes === 'Delete' ? 'btn-danger' : 'btn-main'} onClick={() => answer(true)}>{q.yes}</button>
      </div>
    </dialog>
  );
}
