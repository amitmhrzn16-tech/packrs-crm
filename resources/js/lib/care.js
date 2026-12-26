/** The words for vendors' figures and WhatsApp problems, kept out of the pages. */
export const rupees = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
export const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const moment = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
export const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** "3 times, last 26 Dec, 2:10 pm, in its group" */
export const saidWhen = (p) => `${p.times > 1 ? `${p.times} times, last ` : ''}${moment(p.said_at)}, ${p.via === 'group' ? 'in its group' : 'in its chat with us'}`;

/** The facts of one vendor in the order somebody asks: [words, value, colour]. A `null` late means nobody counts it. */
export function factsOf(f) {
  const facts = [['Parcels, last 30 days', String(f.parcels)], ['On the way', String(f.on_the_way)]];
  if (f.late != null) facts.push(['Late, 2 days without a change', String(f.late), f.late > 0 ? 'warn' : '']);
  facts.push(['Cancelled', String(f.cancelled)], ['Last parcel', f.last_parcel_on ? day(f.last_parcel_on) : 'None']);
  if (f.cod_to_pay !== undefined) {
    facts.push([f.cod_to_pay >= 0 ? 'COD not marked paid in the DMS' : 'Charges it owes us', rupees(Math.abs(f.cod_to_pay)), 'strong'],
      ['COD on the way', rupees(f.cod_on_the_way)], ['COD paid out', rupees(f.cod_paid)], ['Delivery charges due', rupees(f.charges_due)]);
  }
  return facts;
}

/** What went wrong, in the server's own words when it has them. */
export const wordsOf = (e) => Object.values(e?.response?.data?.errors ?? {}).flat()[0] ?? e?.response?.data?.message ?? "That didn't work. Check the connection and try again.";
