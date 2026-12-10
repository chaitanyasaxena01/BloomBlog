import { Link, NavLink } from 'react-router-dom';
import { Moon, PenSquare, Rss, Sun } from 'lucide-react';
import { Container, Logo, LogoutBtn } from '../index';
import { useTheme } from '../../lib/themeContext';
import { useSession } from '../../lib/sessionContext';
import apiService from '../../lib/api';

function Header() {
  const { isSignedIn, isDemo, user } = useSession();
  const { theme, toggleTheme } = useTheme();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-secondary-100 text-secondary-900 dark:bg-secondary-800 dark:text-secondary-50'
        : 'text-secondary-600 hover:text-secondary-900 hover:bg-secondary-100/70 dark:text-secondary-400 dark:hover:text-secondary-100 dark:hover:bg-secondary-800/70'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-secondary-200/80 dark:border-secondary-800/80 bg-[#fafaf8]/90 dark:bg-[#111110]/90 backdrop-blur-md">
      <Container>
        <nav className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="transition-opacity hover:opacity-85">
              <Logo />
            </Link>
            <div className="hidden sm:flex items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Explore
              </NavLink>
              {isSignedIn && (
                <NavLink to="/dashboard" className={navLinkClass}>
                  Studio
                </NavLink>
              )}
              <a
                href={apiService.getFeedUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-secondary-500 hover:text-primary-600 dark:text-secondary-400 dark:hover:text-primary-400 transition-colors"
                title="RSS Feed"
              >
                <Rss className="h-3.5 w-3.5" />
                RSS
              </a>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDemo && (
              <span className="hidden md:inline-flex items-center rounded-full bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-800 px-2.5 py-0.5 text-xs font-medium text-primary-700 dark:text-primary-300">
                Demo Studio
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-secondary-200 dark:border-secondary-800 text-secondary-600 dark:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {isSignedIn ? (
              <>
                <Link
                  to="/add-post"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700 transition-colors"
                >
                  <PenSquare className="h-4 w-4" />
                  <span>Write</span>
                </Link>
                <Link
                  to="/dashboard"
                  className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-secondary-200 dark:border-secondary-800 px-2.5 py-1.5 text-sm font-medium text-secondary-700 dark:text-secondary-200 hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
                  title={user?.email || 'Creator Studio'}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900 text-xs font-semibold text-primary-700 dark:text-primary-300">
                    {(user?.name || 'A').charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[110px] truncate">{user?.name || 'Studio'}</span>
                </Link>
                <LogoutBtn />
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-sm font-medium text-secondary-700 dark:text-secondary-200 hover:text-secondary-950 dark:hover:text-white transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700 transition-colors"
                >
                  Start writing
                </Link>
              </>
            )}
          </div>
        </nav>
      </Container>
    </header>
  );
}

export default Header;
