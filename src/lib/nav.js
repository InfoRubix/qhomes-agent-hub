// The sidebar menu for each role, and the title shown at the top of each page.
// `legacy` is the same screen in the old app, used until the screen is converted.

export const ROLE_LABEL = { agent: 'Agent', leader: 'Team leader', hq: 'HQ admin' };

export const NAV = {
  agent: [
    { group: 'My work', items: [
      { href: '/dashboard', label: 'Dashboard', icon: 'home' },
      { href: '/listings', label: 'Listings & co-broke', icon: 'list' },
      { href: '/qhomeprop', label: 'My QHomeProp page', icon: 'page' },
      { href: '/academy', label: 'Video Academy', icon: 'play' },
      { href: '/challenges', label: 'Challenges', icon: 'qr' },
    ] },
    { group: 'Events & office', items: [
      { href: '/attendance', label: 'Events & attendance', icon: 'pin' },
      { href: '/takwim', label: 'Takwim', icon: 'cal' },
      { href: '/rooms', label: 'Meeting rooms', icon: 'door' },
      { href: '/requests', label: 'Card & baju', icon: 'idcard' },
    ] },
  ],
  leader: [
    { group: 'My team', items: [
      { href: '/dashboard', label: 'Dashboard', icon: 'home' },
      { href: '/team', label: 'Team overview', icon: 'team' },
    ] },
    { group: 'Leader tools', items: [
      { href: '/takwim', label: 'Takwim', icon: 'cal' },
      { href: '/rooms', label: 'Meeting rooms', icon: 'door' },
      { href: '/requests', label: 'Card & baju', icon: 'idcard' },
    ] },
  ],
  hq: [
    { group: 'Today', items: [
      { href: '/dashboard', label: 'Dashboard', icon: 'home' },
      { href: '/admin/approvals', label: 'Approvals', icon: 'list' },
      { href: '/admin/leads', label: 'Leads', icon: 'chat' },
      { href: '/admin/reminders', label: 'Reminders', icon: 'bell', badge: 'reminders' },
    ] },
    { group: 'Offices & people', items: [
      { href: '/admin/teams', label: 'Offices & teams', icon: 'pin' },
      { href: '/admin/agents', label: 'Agents', icon: 'team' },
      { href: '/admin/awards', label: 'Awards', icon: 'idcard' },
    ] },
    { group: 'Training & events', items: [
      { href: '/admin/academy', label: 'Academy', icon: 'play' },
      { href: '/admin/challenges', label: 'Challenges', icon: 'qr' },
      { href: '/admin/attendance', label: 'Attendance', icon: 'pin' },
      { href: '/admin/qr', label: 'Venue QR', icon: 'qr' },
    ] },
    { group: 'Office', items: [
      { href: '/takwim', label: 'Takwim', icon: 'cal' },
      { href: '/rooms', label: 'Meeting rooms', icon: 'door' },
      { href: '/admin/baju', label: 'Baju & cards', icon: 'idcard' },
    ] },
  ],
};

// Page titles: [title, subtitle]. The subtitle can use the signed-in user.
export const PAGES = {
  '/dashboard': { title: 'Dashboard', sub: (u) => u.role === 'hq' ? 'HQ admin · company overview' : u.role === 'leader' ? 'Team leader · ' + (u.team || 'no team yet') : [u.branch && u.branch + ' office', u.team].filter(Boolean).join(' · '), legacy: '#dashboard' },
  '/academy': { title: 'Video Academy', sub: 'Subjects and lessons', legacy: '#academy' },
  '/listings': { title: 'Listings & co-broke', sub: 'All QHomes listings', legacy: '#listings' },
  '/challenges': { title: 'Challenges', sub: 'Live challenges and your tasks', legacy: '#challenges' },
  '/qhomeprop': { title: 'My QHomeProp page', sub: 'What buyers see', legacy: '#qhomeprop' },
  '/attendance': { title: 'Events & attendance', sub: (u) => new Date().getFullYear() + ' record' + (u.team ? ' · ' + u.team : ''), legacy: '#attendance' },
  '/takwim': { title: 'Takwim', sub: 'QHomes and manager programs by quarter', legacy: '#takwim' },
  '/rooms': { title: 'Meeting rooms', sub: 'Book a room', legacy: '#rooms' },
  '/requests': { title: 'Business card & baju', sub: 'Orders go straight to HQ', legacy: '#requests' },
  '/team': { title: 'My team', sub: (u) => 'Leader view · ' + (u.team || 'no team yet'), legacy: '#team' },
  '/admin/agents': { title: 'Agents', sub: 'HQ admin', legacy: '#cms' },
  '/admin/leads': { title: 'Leads', sub: 'HQ admin', legacy: '#cms' },
  '/admin/teams': { title: 'Offices & teams', sub: 'HQ admin', legacy: '#cms' },
  '/admin/academy': { title: 'Academy', sub: 'HQ admin', legacy: '#cms' },
  '/admin/challenges': { title: 'Challenges', sub: 'HQ admin', legacy: '#cms' },
  '/admin/challenges/edit': { title: 'Challenge', sub: 'HQ admin · details, tasks and poster', legacy: '#cms' },
  '/admin/challenges/winners': { title: 'Announce winners', sub: 'HQ admin · winners, message and poster', legacy: '#cms' },
  '/admin/attendance': { title: 'Attendance', sub: 'HQ admin', legacy: '#cms' },
  '/admin/reminders': { title: 'Reminders', sub: 'HQ admin · inactive agents and Academy', legacy: '#cms' },
  '/admin/qr': { title: 'Venue QR', sub: 'HQ admin', legacy: '#cms' },
  '/admin/awards': { title: 'Awards', sub: 'HQ admin', legacy: '#cms' },
  '/admin/approvals': { title: 'Approvals', sub: 'HQ admin', legacy: '#cms' },
  '/admin/baju': { title: 'Baju & cards', sub: 'HQ admin · shirt options, baju orders, business cards', legacy: '#cms' },
};

export const pageInfo = (path, user) => {
  const p = PAGES[path] || { title: 'QHomes Agent Hub', sub: '' };
  return { ...p, sub: typeof p.sub === 'function' ? p.sub(user) : p.sub };
};

// Pages opened from another page (not in the menu) belong to that page's menu item.
export const PARENT = { '/admin/challenges/edit': '/admin/challenges', '/admin/challenges/winners': '/admin/challenges' };
export const menuPath = (path) => PARENT[path] || path;

// Can this role open this page?
export const canOpen = (role, path) =>
  (NAV[role] || []).some((g) => g.items.some((it) => it.href === menuPath(path)));
