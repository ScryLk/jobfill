import { useEffect, useMemo, useState, type FC, type ReactNode } from 'react';
import { getProfile, onProfileChange } from '@/storage/profile-store';
import { computeProfileCompleteness } from '@/utils/profile-completeness';
import type { Profile } from '@/types';
import {
  IconChevron,
  IconClock,
  IconGlobe,
  IconHome,
  IconInfo,
  IconMore,
  IconNote,
  IconSettings,
  IconUser,
} from './components/Icons';
import { ProfilePage, type ProfileSubTab, profileSubTabs } from './pages/Profile';
import { SavedAnswersPage } from './pages/SavedAnswers';
import { LearnedSitesPage } from './pages/LearnedSites';
import { HistoryPage } from './pages/History';
import { SettingsPage } from './pages/Settings';
import { AboutPage } from './pages/About';
import { HomePage } from './pages/Home';
import { ReviewScreen } from './review/ReviewScreen';
import { useReviewStore } from './review/review-store';

type MainTab =
  | 'home'
  | 'profile'
  | 'answers'
  | 'sites'
  | 'history'
  | 'settings'
  | 'about';

interface NavEntry {
  key: MainTab;
  label: string;
  icon: ReactNode;
}

const primaryNav: NavEntry[] = [
  { key: 'home', label: 'Início', icon: <IconHome /> },
  { key: 'profile', label: 'Perfil', icon: <IconUser /> },
  { key: 'answers', label: 'Respostas Salvas', icon: <IconNote /> },
  { key: 'sites', label: 'Sites Aprendidos', icon: <IconGlobe /> },
  { key: 'history', label: 'Histórico', icon: <IconClock /> },
  { key: 'settings', label: 'Configurações', icon: <IconSettings /> },
];

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'JF';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase() || 'JF';
}

function firstName(profile: Profile | null): string {
  if (!profile) return 'Você';
  const pref = profile.personal.preferredName?.trim();
  if (pref) return pref;
  const full = profile.personal.fullName.trim();
  if (!full) return 'Você';
  return full.split(/\s+/)[0];
}

export const App: FC = () => {
  const [tab, setTab] = useState<MainTab>('profile');
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>('pessoais');
  const [profile, setProfile] = useState<Profile | null>(null);
  const reviewing = useReviewStore((s) => s.result !== null);

  useEffect(() => {
    getProfile().then(setProfile);
    const off = onProfileChange(setProfile);
    return off;
  }, []);

  const completeness = useMemo(
    () => (profile ? computeProfileCompleteness(profile) : 0),
    [profile],
  );

  const userName = firstName(profile);
  const initials = initialsFrom(profile?.personal.fullName ?? '');

  return (
    <div className="p-6">
      {reviewing && <ReviewScreen />}
      <div className="jf-shell">
        <aside className="jf-sidebar">
          <div className="mb-5 flex items-center gap-3 px-2">
            <img
              src={chrome.runtime.getURL('icons/icon-48.png')}
              alt=""
              className="jf-avatar jf-avatar-image"
              aria-hidden
            />
            <div>
              <div className="text-[15px] font-semibold text-ink">JobFill</div>
              <div className="text-caption text-ink-tertiary">v0.1.0 · MVP</div>
            </div>
          </div>

          <div className="jf-nav-section-label">Menu</div>
          <ul className="flex flex-col gap-0.5">
            {primaryNav.map((entry) => {
              const active = tab === entry.key;
              const isProfile = entry.key === 'profile';
              return (
                <li key={entry.key}>
                  <button
                    type="button"
                    onClick={() => setTab(entry.key)}
                    className={`jf-nav-item ${active ? 'is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className="shrink-0">{entry.icon}</span>
                    <span className="flex-1">{entry.label}</span>
                    {isProfile && <IconChevron open={active} />}
                  </button>
                  {isProfile && active && (
                    <ul className="mt-1 flex flex-col gap-px pl-9">
                      {profileSubTabs.map((sub) => (
                        <li key={sub.key}>
                          <button
                            type="button"
                            onClick={() => setProfileSubTab(sub.key)}
                            className={`jf-nav-subitem ${
                              profileSubTab === sub.key ? 'is-active' : ''
                            }`}
                          >
                            {sub.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="jf-nav-section-label">Sobre</div>
          <ul className="flex flex-col gap-0.5">
            <li>
              <button
                type="button"
                onClick={() => setTab('about')}
                className={`jf-nav-item ${tab === 'about' ? 'is-active' : ''}`}
                aria-current={tab === 'about' ? 'page' : undefined}
              >
                <span className="shrink-0">
                  <IconInfo />
                </span>
                <span>Sobre</span>
              </button>
            </li>
          </ul>

          <div className="mt-4 rounded-lg bg-surface-2 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs text-ink-secondary">
              <span>Perfil completo</span>
              <strong className="text-ink font-semibold">
                {Math.round(completeness * 100)}%
              </strong>
            </div>
            <div className="jf-progress-track">
              <div
                className="jf-progress-fill"
                style={{ width: `${Math.max(4, Math.round(completeness * 100))}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTab('profile')}
            className="jf-user-card mt-auto"
            aria-label="Abrir perfil"
          >
            <div className="jf-avatar" aria-hidden>
              {initials}
            </div>
            <span className="flex-1 text-left text-[13px] font-medium text-ink">
              {userName}
            </span>
            <span className="text-ink-tertiary p-1">
              <IconMore />
            </span>
          </button>
        </aside>

        <main className="jf-main">
          {tab === 'home' && <HomePage onGoToProfile={() => setTab('profile')} />}
          {tab === 'profile' && (
            <ProfilePage subTab={profileSubTab} onSubTabChange={setProfileSubTab} />
          )}
          {tab === 'answers' && <SavedAnswersPage />}
          {tab === 'sites' && <LearnedSitesPage />}
          {tab === 'history' && <HistoryPage />}
          {tab === 'settings' && <SettingsPage />}
          {tab === 'about' && <AboutPage />}
        </main>
      </div>
    </div>
  );
};
