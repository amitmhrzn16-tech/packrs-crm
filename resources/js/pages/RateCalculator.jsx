import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, MapPin, Plus, Trash2, Pencil, Check, X, Save, Upload, FileDown, AlertCircle, Phone, ChevronDown } from 'lucide-react';
import { authApi, ratesApi } from '../lib/api';
import PageHeader from '../components/PageHeader';

const SERVICE_TYPES = [
  { value: 'inside_valley',   label: 'Inside Valley',           desc: 'Default 100 up to 3 kg, 50 per extra kg' },
  { value: 'branch_delivery', label: 'Branch Delivery',         desc: 'Default 70 up to 1 kg, additional kg = base × extra' },
  { value: 'express_home',    label: 'Express Home Delivery',   desc: 'Base up to 2 kg, +base/2 per extra kg' },
  { value: 'express_branch',  label: 'Express Branch Delivery', desc: 'Base up to 2 kg, +base/2 per extra kg' },
];

const MODES = [
  { value: 'flat',          label: 'Flat per kg',          hint: 'Each extra kg charged at the additional kg rate' },
  { value: 'base_multiply', label: 'Base × extra kg',      hint: 'Each extra kg charged at the base rate' },
  { value: 'half_base',     label: 'Half base per kg',     hint: 'Each extra kg charged at half the base rate' },
];

const SERVICE_LABEL = Object.fromEntries(SERVICE_TYPES.map((s) => [s.value, s.label]));
const MODE_LABEL    = Object.fromEntries(MODES.map((m) => [m.value, m.label]));

export default function RateCalculator() {
  const me = useQuery({ queryKey: ['me'], queryFn: () => authApi.me(), retry: false });
  const isAdmin = me.data?.is_admin || me.data?.role === 'admin';
  const canManage = isAdmin || (me.data?.permissions?.includes('rates.manage') ?? false);

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      <PageHeader
        title="Rate calculator"
        subtitle={canManage
          ? 'Calculate delivery prices and manage per-location rates.'
          : 'Calculate delivery prices.'}
        showFilters={false}
      />
      <div className={`grid grid-cols-1 ${canManage ? 'lg:grid-cols-3' : ''} gap-6`}>
        <div className={canManage ? 'lg:col-span-1' : ''}>
          <CalculatorCard />
        </div>
        {canManage && (
          <div className="lg:col-span-2">
            <RatesManager />
          </div>
        )}
      </div>
    </div>
  );
}

function CalculatorCard() {
  const { data: ratesData } = useQuery({ queryKey: ['delivery-rates'], queryFn: () => ratesApi.list() });
  const rates = ratesData?.data ?? [];

  const [from] = useState('Chabahil');
  const [serviceType, setServiceType] = useState('inside_valley');
  const [toLocation, setToLocation] = useState('');
  const [weight, setWeight] = useState('1');

  const matching = useMemo(
    () => rates.filter((r) => r.service_type === serviceType && r.active),
    [rates, serviceType],
  );

  // Auto-fill the destination only when the service type changes or rates first
  // load. Never override what the user is typing — the prior version reset
  // toLocation on every keystroke that didn't exactly match a configured rate,
  // which made the combobox feel un-typeable.
  const prevServiceRef = useRef(null);
  useEffect(() => {
    const serviceChanged = prevServiceRef.current !== serviceType;
    prevServiceRef.current = serviceType;
    if (serviceChanged || !toLocation) {
      setToLocation(matching[0]?.to_location ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceType, matching]);

  const selectedRate = matching.find((r) => r.to_location === toLocation);

  const calc = useMutation({
    mutationFn: () => ratesApi.calculate({
      rate_id: selectedRate?.id,
      weight_kg: Number(weight),
    }),
  });

  const w = Number(weight);
  const canCalc = selectedRate && Number.isFinite(w) && w > 0;

  return (
    <div className="card p-6 space-y-4">
      <div className="flex items-center gap-2">
        <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 grid place-items-center">
          <Calculator size={18} />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Calculate delivery</h2>
          <p className="text-xs text-slate-500">Pick a destination, service type, and weight.</p>
        </div>
      </div>

      <Field label="From">
        <input value={from} readOnly className="input bg-slate-50 cursor-not-allowed" />
      </Field>

      <Field label="Service type">
        <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className="input">
          {SERVICE_TYPES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-slate-500">
          {SERVICE_TYPES.find((s) => s.value === serviceType)?.desc}
        </p>
      </Field>

      <Field label="To">
        <ToLocationCombobox
          rates={matching}
          value={toLocation}
          onChange={setToLocation}
        />
        {toLocation && !selectedRate && matching.length > 0 && (
          <p className="mt-1 text-[11px] text-amber-600">No exact match — pick from the dropdown to calculate.</p>
        )}
        {selectedRate?.areas_covered?.length > 0 && (
          <p className="mt-1 text-[11px] text-slate-500 flex items-start gap-1">
            <MapPin size={11} className="mt-0.5 shrink-0" />
            <span><span className="font-medium text-slate-600">Areas covered:</span> {selectedRate.areas_covered.join(', ')}</span>
          </p>
        )}
        {selectedRate?.contact_number && (
          <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
            <Phone size={11} className="shrink-0" />
            <span className="font-medium text-slate-600">Contact:</span>
            <a href={`tel:${selectedRate.contact_number}`} className="hover:text-emerald-600">{selectedRate.contact_number}</a>
          </p>
        )}
      </Field>

      <Field label="Weight (kg)">
        <input
          type="number"
          min="0.01"
          step="0.1"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          className="input"
        />
      </Field>

      <button
        type="button"
        onClick={() => calc.mutate()}
        disabled={!canCalc || calc.isPending}
        className="btn-primary w-full justify-center disabled:opacity-50"
      >
        <Calculator size={14} /> {calc.isPending ? 'Calculating…' : 'Calculate'}
      </button>

      {calc.data?.data && (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-xs uppercase tracking-wider text-emerald-700 font-semibold">Total</span>
            <span className="text-2xl font-bold text-emerald-900">Rs {Number(calc.data.data.calculation.total).toFixed(2)}</span>
          </div>
          <Breakdown calc={calc.data.data.calculation} />
        </div>
      )}

      {calc.isError && (
        <p className="text-xs text-red-600">
          {calc.error?.response?.data?.message ?? 'Could not calculate the rate.'}
        </p>
      )}
    </div>
  );
}

function Breakdown({ calc }) {
  return (
    <dl className="grid grid-cols-2 gap-1 text-[11px] text-slate-600">
      <dt>Base rate</dt><dd className="text-right font-medium">Rs {Number(calc.base_rate).toFixed(2)}</dd>
      <dt>Includes up to</dt><dd className="text-right font-medium">{Number(calc.base_kg_limit).toFixed(2)} kg</dd>
      <dt>Extra kg charged</dt><dd className="text-right font-medium">{calc.extra_kg_units}</dd>
      <dt>Per extra kg</dt><dd className="text-right font-medium">Rs {Number(calc.per_extra_kg).toFixed(2)} <span className="text-slate-400">({MODE_LABEL[calc.mode] ?? calc.mode})</span></dd>
      <dt>Extra charge</dt><dd className="text-right font-medium">Rs {Number(calc.extra_charge).toFixed(2)}</dd>
    </dl>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function ToLocationCombobox({ rates, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const query = value ?? '';
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rates;
    return rates.filter((r) => {
      const inName = r.to_location.toLowerCase().includes(q);
      const inAreas = (r.areas_covered ?? []).some((a) => a.toLowerCase().includes(q));
      return inName || inAreas;
    });
  }, [rates, query]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  useEffect(() => { setHighlight(0); }, [query, open]);

  const select = (rate) => {
    onChange(rate.to_location);
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      setHighlight((h) => Math.min(h + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(0, h - 1));
    } else if (e.key === 'Enter') {
      if (open && filtered[highlight]) {
        e.preventDefault();
        select(filtered[highlight]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const empty = rates.length === 0;

  return (
    <div ref={wrapRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => { onChange(e.target.value); if (!open) setOpen(true); }}
        onFocus={() => !empty && setOpen(true)}
        onClick={() => !empty && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={empty ? 'No locations configured for this service' : 'Type or click to pick a destination…'}
        autoComplete="off"
        disabled={empty}
        className="input pr-9"
      />
      <button
        type="button"
        onClick={() => !empty && setOpen((o) => !o)}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex items-center px-2 text-slate-400 hover:text-slate-600 disabled:opacity-30"
        disabled={empty}
        aria-label="Toggle destinations"
      >
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && filtered.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-20 left-0 right-0 mt-1 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1"
        >
          {filtered.map((r, i) => (
            <li
              key={r.id}
              role="option"
              aria-selected={i === highlight}
              onMouseDown={(e) => { e.preventDefault(); select(r); }}
              onMouseEnter={() => setHighlight(i)}
              className={`px-3 py-2 cursor-pointer ${i === highlight ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
            >
              <div className="text-sm font-medium text-slate-900">{r.to_location}</div>
              {r.areas_covered?.length > 0 && (
                <div className="text-[11px] text-slate-500 truncate">
                  Areas: {r.areas_covered.slice(0, 4).join(', ')}{r.areas_covered.length > 4 ? '…' : ''}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {open && filtered.length === 0 && !empty && (
        <div className="absolute z-20 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg px-3 py-2 text-xs text-slate-500">
          No matches for &ldquo;{query}&rdquo;.
        </div>
      )}
    </div>
  );
}

function RatesManager() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['delivery-rates'], queryFn: () => ratesApi.list() });
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const remove = useMutation({
    mutationFn: (id) => ratesApi.remove(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['delivery-rates'] }),
  });

  const rows = data?.data ?? [];

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Configured rates</h2>
          <p className="text-xs text-slate-500">{rows.length} rule{rows.length === 1 ? '' : 's'} · add or edit per location & service.</p>
        </div>
        <div className="flex items-center gap-2">
          <BulkUpload />
          <button
            type="button"
            onClick={() => { setAdding(true); setEditingId(null); }}
            className="btn-primary text-xs py-1.5 px-3"
          >
            <Plus size={14} /> Add rate
          </button>
        </div>
      </div>

      {adding && (
        <RateForm
          mode="create"
          onCancel={() => setAdding(false)}
          onSaved={() => { setAdding(false); qc.invalidateQueries({ queryKey: ['delivery-rates'] }); }}
        />
      )}

      {isLoading ? (
        <p className="px-6 py-8 text-sm text-slate-500">Loading rates…</p>
      ) : rows.length === 0 ? (
        <p className="px-6 py-8 text-sm text-slate-500">No rates yet. Click <strong>Add rate</strong> to create the first one.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="px-6 py-3">
              {editingId === r.id ? (
                <RateForm
                  mode="edit"
                  initial={r}
                  onCancel={() => setEditingId(null)}
                  onSaved={() => { setEditingId(null); qc.invalidateQueries({ queryKey: ['delivery-rates'] }); }}
                />
              ) : (
                <RateRow
                  rate={r}
                  onEdit={() => { setEditingId(r.id); setAdding(false); }}
                  onDelete={() => { if (confirm(`Delete rate for ${r.to_location} (${SERVICE_LABEL[r.service_type]})?`)) remove.mutate(r.id); }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RateRow({ rate, onEdit, onDelete }) {
  const perExtra = rate.additional_kg_mode === 'flat'
    ? `Rs ${Number(rate.additional_kg_rate ?? 0).toFixed(2)} / kg`
    : rate.additional_kg_mode === 'base_multiply'
      ? `Rs ${Number(rate.base_rate).toFixed(2)} / kg (= base)`
      : `Rs ${(Number(rate.base_rate) / 2).toFixed(2)} / kg (= base/2)`;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-slate-900">{rate.to_location}</span>
          <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded ring-1 ring-emerald-100">
            {SERVICE_LABEL[rate.service_type] ?? rate.service_type}
          </span>
          {!rate.active && (
            <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded ring-1 ring-slate-200">
              Inactive
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span><span className="text-slate-400">From</span> {rate.from_location}</span>
          <span>Base <span className="text-slate-700 font-medium">Rs {Number(rate.base_rate).toFixed(2)}</span> up to <span className="text-slate-700 font-medium">{Number(rate.base_kg_limit).toFixed(2)} kg</span></span>
          <span>Extra: <span className="text-slate-700 font-medium">{perExtra}</span></span>
        </div>
        {rate.areas_covered?.length > 0 && (
          <div className="mt-1 text-[11px] text-slate-500">
            <MapPin size={11} className="inline mr-1" />Areas: {rate.areas_covered.join(', ')}
          </div>
        )}
        {rate.contact_number && (
          <div className="mt-0.5 text-[11px] text-slate-500">
            <Phone size={11} className="inline mr-1" />
            <a href={`tel:${rate.contact_number}`} className="hover:text-emerald-600">{rate.contact_number}</a>
          </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button onClick={onEdit} className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50" title="Edit">
          <Pencil size={14} />
        </button>
        <button onClick={onDelete} className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" title="Delete">
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}

function RateForm({ mode, initial, onCancel, onSaved }) {
  const isEdit = mode === 'edit';
  const [form, setForm] = useState({
    from_location:       initial?.from_location ?? 'Chabahil',
    to_location:         initial?.to_location ?? '',
    service_type:        initial?.service_type ?? 'inside_valley',
    base_rate:           initial?.base_rate ?? 100,
    base_kg_limit:       initial?.base_kg_limit ?? 3,
    additional_kg_mode:  initial?.additional_kg_mode ?? 'flat',
    additional_kg_rate:  initial?.additional_kg_rate ?? 50,
    areas_covered:       (initial?.areas_covered ?? []).join(', '),
    contact_number:      initial?.contact_number ?? '',
    active:              initial?.active ?? true,
  });

  const set = (k) => (e) => {
    const v = e?.target?.type === 'checkbox' ? e.target.checked : e?.target?.value ?? e;
    setForm((f) => ({ ...f, [k]: v }));
  };

  // Apply sensible defaults when service type changes (only on create or when blank).
  useEffect(() => {
    if (isEdit) return;
    const presets = {
      inside_valley:   { base_rate: 100, base_kg_limit: 3, additional_kg_mode: 'flat',          additional_kg_rate: 50 },
      branch_delivery: { base_rate: 70,  base_kg_limit: 1, additional_kg_mode: 'base_multiply', additional_kg_rate: null },
      express_home:    { base_rate: 200, base_kg_limit: 2, additional_kg_mode: 'half_base',     additional_kg_rate: null },
      express_branch:  { base_rate: 150, base_kg_limit: 2, additional_kg_mode: 'half_base',     additional_kg_rate: null },
    };
    const p = presets[form.service_type];
    if (p) setForm((f) => ({ ...f, ...p }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.service_type]);

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        from_location:       form.from_location || 'Chabahil',
        to_location:         form.to_location.trim(),
        service_type:        form.service_type,
        base_rate:           Number(form.base_rate),
        base_kg_limit:       Number(form.base_kg_limit),
        additional_kg_mode:  form.additional_kg_mode,
        additional_kg_rate:  form.additional_kg_mode === 'flat' ? Number(form.additional_kg_rate ?? 0) : null,
        areas_covered:       form.areas_covered
          ? form.areas_covered.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
        contact_number:      form.contact_number.trim() || null,
        active: !!form.active,
      };
      return isEdit ? ratesApi.update(initial.id, payload) : ratesApi.create(payload);
    },
    onSuccess: onSaved,
  });

  const valid = form.to_location.trim().length > 0 && Number(form.base_rate) >= 0 && Number(form.base_kg_limit) >= 0;
  const showFlatRate = form.additional_kg_mode === 'flat';

  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="To location"><input value={form.to_location} onChange={set('to_location')} placeholder="e.g. Pokhara" className="input" /></Field>
        <Field label="From location"><input value={form.from_location} onChange={set('from_location')} className="input" /></Field>
        <Field label="Service type">
          <select value={form.service_type} onChange={set('service_type')} className="input">
            {SERVICE_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Field>
        <Field label="Additional kg mode">
          <select value={form.additional_kg_mode} onChange={set('additional_kg_mode')} className="input">
            {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">{MODES.find((m) => m.value === form.additional_kg_mode)?.hint}</p>
        </Field>
        <Field label="Base rate (Rs)"><input type="number" min="0" step="0.01" value={form.base_rate} onChange={set('base_rate')} className="input" /></Field>
        <Field label="Base includes (kg)"><input type="number" min="0" step="0.1" value={form.base_kg_limit} onChange={set('base_kg_limit')} className="input" /></Field>
        {showFlatRate && (
          <Field label="Additional kg rate (Rs / kg)">
            <input type="number" min="0" step="0.01" value={form.additional_kg_rate ?? ''} onChange={set('additional_kg_rate')} className="input" />
          </Field>
        )}
        <Field label="Areas covered (comma-separated)">
          <input value={form.areas_covered} onChange={set('areas_covered')} placeholder="Lakeside, Chipledhunga" className="input" />
        </Field>
        <Field label="Contact number">
          <input
            type="tel"
            value={form.contact_number}
            onChange={set('contact_number')}
            placeholder="e.g. 9801234567"
            className="input"
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input type="checkbox" checked={!!form.active} onChange={set('active')} />
        Active (available for calculations)
      </label>

      {save.isError && (
        <p className="text-xs text-red-600">
          {save.error?.response?.data?.message
            ?? Object.values(save.error?.response?.data?.errors ?? {})[0]?.[0]
            ?? 'Could not save rate.'}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn-secondary text-xs py-1.5 px-3">
          <X size={13} /> Cancel
        </button>
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={!valid || save.isPending}
          className="btn-primary text-xs py-1.5 px-3 disabled:opacity-50"
        >
          {isEdit ? <Check size={13} /> : <Save size={13} />}
          {save.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Create rate'}
        </button>
      </div>
    </div>
  );
}

function BulkUpload() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState('upsert');

  const upload = useMutation({
    mutationFn: () => ratesApi.bulkUpload(file, mode),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['delivery-rates'] }),
  });

  const downloadTemplate = useMutation({
    mutationFn: () => ratesApi.downloadTemplate(),
  });

  const reset = () => {
    setFile(null);
    upload.reset();
  };

  const close = () => {
    if (upload.isPending) return;
    setOpen(false);
    reset();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-secondary text-xs py-1.5 px-3"
      >
        <Upload size={14} /> Bulk upload
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={close}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Bulk upload rates</h3>
                <p className="text-xs text-slate-500 mt-0.5">Upload an .xlsx, .xls or .csv file. Use the template for the expected columns.</p>
              </div>
              <button
                type="button"
                onClick={close}
                className="p-1.5 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => downloadTemplate.mutate()}
              disabled={downloadTemplate.isPending}
              className="text-xs inline-flex items-center gap-1.5 text-emerald-600 hover:text-emerald-800 disabled:opacity-50"
            >
              <FileDown size={13} /> {downloadTemplate.isPending ? 'Preparing…' : 'Download template (.xlsx)'}
            </button>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              <p className="font-semibold text-slate-700">Column reference</p>
              <p className="mt-0.5 font-mono text-[10px] leading-snug">
                A <span className="text-slate-400">to_location</span> · B <span className="text-slate-400">service_type</span> · C <span className="text-slate-400">base_rate</span> · D <span className="text-slate-400">base_kg_limit</span> · E <span className="text-slate-400">additional_kg_mode</span> · F <span className="text-slate-400">additional_kg_rate</span> · G <span className="text-slate-400">areas_covered</span> · <span className="text-emerald-700 font-semibold">H contact_number</span> · I <span className="text-slate-400">from_location</span> · J <span className="text-slate-400">active</span>
              </p>
              <p className="mt-1">Column <strong className="text-emerald-700">H = branch contact number</strong> (optional, e.g. <code>9801234567</code>).</p>
            </div>

            <Field label="Spreadsheet file">
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => { setFile(e.target.files?.[0] ?? null); upload.reset(); }}
                className="block w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:text-white file:font-medium hover:file:bg-emerald-700 file:cursor-pointer"
              />
            </Field>

            <Field label="Import mode">
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="input">
                <option value="upsert">Upsert — update existing (from + to + service), insert new</option>
                <option value="append">Append — always insert new rows</option>
                <option value="replace">Replace — wipe all rates first, then insert</option>
              </select>
            </Field>

            {upload.isError && (
              <div className="flex items-start gap-2 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg p-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{upload.error?.response?.data?.message ?? 'Upload failed.'}</span>
              </div>
            )}

            {upload.data?.data && (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-xs space-y-2">
                <p className="font-semibold text-emerald-800">{upload.data.message}</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <Stat label="Created" value={upload.data.data.created} />
                  <Stat label="Updated" value={upload.data.data.updated} />
                  <Stat label="Skipped" value={upload.data.data.skipped.length} tone="amber" />
                </div>
                {upload.data.data.skipped.length > 0 && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-amber-700 font-medium">Skipped row details</summary>
                    <ul className="mt-1 space-y-1">
                      {upload.data.data.skipped.map((s, i) => (
                        <li key={i} className="text-amber-800">
                          <span className="font-mono">Row {s.row}:</span> {s.errors.join('; ')}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={close} className="btn-secondary text-xs py-1.5 px-3">Close</button>
              <button
                type="button"
                onClick={() => upload.mutate()}
                disabled={!file || upload.isPending}
                className="btn-primary text-xs py-1.5 px-3 disabled:opacity-50"
              >
                <Upload size={13} /> {upload.isPending ? 'Uploading…' : 'Upload'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ label, value, tone = 'emerald' }) {
  const palette = tone === 'amber'
    ? 'bg-amber-100 text-amber-800 ring-amber-200'
    : 'bg-emerald-100 text-emerald-800 ring-emerald-200';
  return (
    <div className={`rounded-lg ring-1 px-2 py-1.5 ${palette}`}>
      <div className="text-base font-semibold leading-none">{value}</div>
      <div className="text-[10px] uppercase tracking-wider mt-0.5">{label}</div>
    </div>
  );
}
