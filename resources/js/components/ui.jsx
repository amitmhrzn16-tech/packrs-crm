/** The few pieces the pages share. Colour never stands alone: each state has its words. */
const TONES = {
  ok: ['', 'bg-green-600'],
  none: ['soft', 'ring-[1.5px] ring-inset ring-slate-500'],
  run: ['text-brand-600', 'bg-current'],
  warn: ['rounded-full bg-amber-100 px-2.5 py-0.5 font-medium text-amber-900', 'bg-current'],
  bad: ['rounded-full bg-rose-100 px-2.5 py-0.5 font-medium text-rose-800', 'bg-current'],
};

export function State({ tone, children }) {
  const [text, dot] = TONES[tone] ?? TONES.none;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm ${text}`}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

export function Page({ about, action, children }) {
  return (
    <div className="page">
      {(about || action) && (
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-72">{about && <p className="soft">{about}</p>}</div>
          {action}
        </header>
      )}
      {children}
    </div>
  );
}

export function Panel({ title, aside, children, className = '' }) {
  return (
    <section className={`panel mb-5 overflow-hidden ${className}`}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-3 sm:px-5">
          <h2 className="font-semibold">{title}</h2>
          {aside && <div className="soft text-sm">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export const Empty = ({ children }) => <p className="soft max-w-prose px-4 py-6 sm:px-5">{children}</p>;

export const Loading = () => (
  <div role="status" className="space-y-3 p-5">
    <span className="sr-only">Loading</span>
    {[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-lg bg-slate-100 motion-safe:animate-pulse" />)}
  </div>
);

export const Trouble = ({ children }) => (children ? <p role="alert" className="mb-4 rounded-lg bg-rose-100 px-4 py-3 text-rose-800">{children}</p> : null);

export function Switch({ id, on, busy, onFlip }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={id} disabled={busy} onClick={onFlip}
      className={`relative h-11 w-[68px] shrink-0 rounded-full border-[1.5px] disabled:opacity-60 ${on ? 'border-press bg-press' : 'border-slate-500 bg-surface'}`}>
      <span className={`absolute top-1/2 h-7 w-7 -translate-y-1/2 rounded-full transition-[left] ${on ? 'left-[34px] bg-onpress' : 'left-1.5 bg-slate-500'}`} />
      <span className="sr-only">{on ? 'On' : 'Off'}</span>
    </button>
  );
}

/** A row of figures in one panel. One that can be pressed filters what is under it. */
export function Tiles({ label, items }) {
  return (
    <section aria-label={label} className="panel mb-5 grid grid-cols-2 overflow-hidden sm:flex">
      {items.filter(Boolean).map(({ value, words, warn, on, onClick }) => {
        const Tag = onClick ? 'button' : 'div';
        return (
          <Tag key={words} {...(onClick ? { type: 'button', onClick, 'aria-pressed': Boolean(on) } : {})}
            className={`-mb-px -mr-px min-w-0 flex-1 border-b border-r border-slate-200 px-4 py-3.5 text-left sm:px-5 ${on ? 'bg-sun-pale dark:bg-slate-100' : onClick ? 'hover:bg-slate-50' : ''}`}>
            <b className={`block text-[1.65rem] font-semibold leading-tight tracking-tight ${warn ? 'text-amber-800' : ''}`}>{value}</b>
            <span className="soft text-sm">{words}</span>
          </Tag>
        );
      })}
    </section>
  );
}

/** The square buttons at the top right of a page. */
export const topButton = 'relative grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-surface text-slate-700 hover:bg-slate-100';
