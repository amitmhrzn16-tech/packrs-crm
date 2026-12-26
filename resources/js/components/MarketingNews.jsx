import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { careApi } from '../lib/api';
import { moment } from '../lib/care';
import { Empty, Panel } from './ui';

const KIND = {
  test: 'Test', note: 'Note', 'lead.new': 'New shop asking', 'lead.yes': 'A shop said yes', 'vendor.waiting': 'Vendor waits', 'vendor.made': 'New vendor', 'vendor.stopped': 'Vendor went quiet', 'vendor.problem': 'Vendor problem',
};

/** What the marketing system told us in the last 7 days. Shown as plain words: nothing in it is acted on by itself. */
export default function MarketingNews() {
  const { data } = useQuery({ queryKey: ['marketing-news'], queryFn: careApi.news, refetchInterval: 60_000 });
  const rows = data?.data ?? [];
  if (!data || (!data.on && rows.length === 0)) return null;

  return (
    <Panel title="From marketing" aside="The last 7 days">
      {rows.length === 0 ? <Empty>No news yet.</Empty> : (
        <ul className="max-h-[420px] divide-y divide-slate-200 overflow-y-auto">
          {rows.map((n) => (
            <li key={n.id} className="px-4 py-3 sm:px-5">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className={n.urgent ? 'font-semibold text-rose-700' : 'font-medium text-brand-700'}>{n.urgent ? 'Urgent' : KIND[n.event] ?? 'News'}</span>
                <span className="soft">{moment(n.at)}{n.from ? `, from ${n.from}` : ''}</span>
              </p>
              <p className="break-words font-semibold">{n.title}</p>
              {n.body && <p className="soft whitespace-pre-line break-words text-sm">{n.body}</p>}
              {n.url && <a href={n.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">Open in marketing <ExternalLink size={14} aria-hidden="true" /></a>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
