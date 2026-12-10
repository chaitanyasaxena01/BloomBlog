import { Link } from 'react-router-dom';
import { Rss } from 'lucide-react';
import Logo from '../Logo';
import Container from '../container/Container';
import apiService from '../../lib/api';
import { useSession } from '../../lib/sessionContext';

function Footer() {
  const { isSignedIn } = useSession();

  return (
    <footer className="mt-16 border-t border-secondary-200/80 dark:border-secondary-800/80 bg-white/70 dark:bg-secondary-950/60">
      <Container>
        <div className="flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Logo />
            <p className="text-sm text-secondary-500 dark:text-secondary-400 max-w-sm">
              Calm, independent publishing with Markdown, local draft safety, and native RSS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-secondary-600 dark:text-secondary-400">
            <Link to="/" className="hover:text-secondary-900 dark:hover:text-secondary-100 transition-colors">
              Explore
            </Link>
            <Link
              to={isSignedIn ? '/add-post' : '/signup'}
              className="hover:text-secondary-900 dark:hover:text-secondary-100 transition-colors"
            >
              Write
            </Link>
            {isSignedIn && (
              <Link
                to="/dashboard"
                className="hover:text-secondary-900 dark:hover:text-secondary-100 transition-colors"
              >
                Creator Studio
              </Link>
            )}
            <a
              href={apiService.getFeedUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              <Rss className="h-3.5 w-3.5" />
              RSS Feed
            </a>
          </div>
        </div>
        <div className="border-t border-secondary-200/60 dark:border-secondary-800/60 py-5 text-xs text-secondary-500 dark:text-secondary-500">
          &copy; {new Date().getFullYear()} BloomBlog. Built for writers who own their words.
        </div>
      </Container>
    </footer>
  );
}

export default Footer;
