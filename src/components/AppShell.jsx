'use client';
// The frame around every signed-in page: sidebar menu (left), header (top), page (middle).
// On phones the sidebar becomes a slide-in menu opened with the ☰ button.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import Logo from './Logo';
import Photo from './Photo';
import { useAuth } from '@/lib/auth';
import { NAV, ROLE_LABEL, menuPath, pageInfo } from '@/lib/nav';
import { openReminders, useHqReminders } from '@/lib/reminders';
import { useProfile } from '@/lib/profile';

function whoLine(user) {
  if (user.role === 'hq') return 'HQ admin · All offices';
  if (user.role === 'leader') return 'Team leader · ' + (user.team || 'no team yet');
  return ['Agent', user.branch && user.branch + ' office'].filter(Boolean).join(' · ');
}

export default function AppShell({ children }) {
  const { user, signOut } = useAuth();
  const { profile, openProfile } = useProfile();
  const path = usePathname();
  const { list: rem } = useHqReminders(user && user.role === 'hq');
  const badges = { reminders: openReminders(rem).length };
  const [menuOpen, setMenuOpen] = useState(false);
  const info = pageInfo(path, user);

  // The phone-menu styles look for a class on <body>.
  useEffect(() => {
    document.body.classList.toggle('navopen', menuOpen);
    return () => document.body.classList.remove('navopen');
  }, [menuOpen]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    const onResize = () => { if (window.innerWidth > 760) setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); };
  }, []);
  useEffect(() => { setMenuOpen(false); window.scrollTo(0, 0); }, [path]);

  return (
    <div className="app enter">
      <aside className="side" id="sideNav">
        <div className="brand">
          <Logo height={40} />
          <div className="brand-name">QHomes Realty<small>AGENT HUB</small></div>
          <button type="button" className="menux" aria-label="Close menu" onClick={() => setMenuOpen(false)}>✕</button>
        </div>
        <div className="rolechip"><span>Signed in as</span><b>{ROLE_LABEL[user.role]}</b></div>
        {NAV[user.role].map((g) => (
          <div className="navgroup" key={g.group}>
            <div className="navlabel">{g.group}</div>
            {g.items.map((it) => (
              <Link key={it.href} href={it.href} className={'nav' + (menuPath(path) === it.href ? ' on' : '')}>
                <Icon name={it.icon} />
                <span>{it.label}</span>
                {it.badge && badges[it.badge] > 0 && <span className="tpill num" data-badge={it.badge} style={{ marginLeft: 'auto' }}>{badges[it.badge]}</span>}
              </Link>
            ))}
          </div>
        ))}
        <div className="me">
          {/* Tap your name or photo to edit your profile (photo, REN, phone). */}
          <button type="button" className="mebtn" id="meEdit" onClick={openProfile} title="Edit my profile">
            <div className="avatar">{profile && profile.pic ? <Photo id={profile.pic} alt={user.name} /> : user.initials}</div>
            <div style={{ minWidth: 0 }}><b>{user.name}</b><span>{whoLine(user)}</span><em>Edit profile</em></div>
          </button>
          <button
            type="button" className="btn ghost sm" aria-label="Sign out" onClick={signOut}
            style={{ marginLeft: 'auto', color: '#a9b7da', padding: 4 }}
          >
            <span style={{ width: 18, height: 18, display: 'block' }}><Icon name="out" /></span>
          </button>
        </div>
      </aside>
      <div className="navscrim" onClick={() => setMenuOpen(false)} />
      <div className="main">
        <header className="top">
          <button
            type="button" className="menubtn" aria-label="Open menu" aria-controls="sideNav"
            aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div><h1>{info.title}</h1><div className="sub">{info.sub}</div></div>
          <div className="spacer" />
        </header>
        <main className="view enter" id="view" key={path}>{children}</main>
      </div>
    </div>
  );
}
