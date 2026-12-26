/** The menu: every page by the name people know it by, in groups. `perm` is what a person needs to see it. */
export const MENU = [
  { key: 'today', label: 'Today', icon: 'today', tabs: [{ to: '/', label: 'Today', perm: 'dashboard.view' }] },
  { key: 'tickets', label: 'Tickets', icon: 'tickets', tabs: [{ to: '/tickets', label: 'Tickets', perm: 'tickets.view' }] },
  { key: 'vendors', label: 'Vendors', icon: 'vendors', tabs: [
    { to: '/vendors', label: 'Vendors and clients', perm: 'vendors.view' }, { to: '/rates', label: 'Rate calculator', perm: 'rates.view' }] },
  { key: 'team', label: 'Team', icon: 'team', tabs: [
    { to: '/chat', label: 'Team chat', perm: 'dashboard.view' }, { to: '/todos', label: 'To-dos', perm: 'dashboard.view' }, { to: '/team', label: 'People', perm: 'team.view' }] },
  { key: 'reports', label: 'Reports', icon: 'reports', tabs: [{ to: '/analytics', label: 'Reports', perm: 'analytics.view' }] },
  { key: 'setup', label: 'Setup', icon: 'setup', tabs: [
    { to: '/automation', label: 'Automation', perm: 'settings.manage' }, { to: '/settings', label: 'Settings', perm: 'settings.view' }] },
];

/** What this person sees. A group with nothing left in it is gone. */
export const menuFor = (may) => MENU
  .map((group) => ({ ...group, tabs: group.tabs.filter((t) => may(t.perm)) }))
  .filter((group) => group.tabs.length > 0)
  .map((group) => ({ ...group, to: group.tabs[0].to }));

/** The group and page an address is in: /tickets/7 is in "Tickets". */
export function placeOf(menu, pathname) {
  for (const group of menu) {
    for (const tab of group.tabs) {
      if (pathname === tab.to || (tab.to !== '/' && pathname.startsWith(`${tab.to}/`))) return { group, tab };
    }
  }
  return null;
}
