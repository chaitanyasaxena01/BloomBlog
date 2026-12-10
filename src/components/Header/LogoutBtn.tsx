import { LogOut } from 'lucide-react';
import { logout } from '../../store/authSlice';
import { useAppDispatch } from '../../store/store';
import { getErrorMessage } from '../../types';
import { useSession } from '../../lib/sessionContext';

function LogoutBtn() {
  const dispatch = useAppDispatch();
  const { signOut } = useSession();

  const logoutHandler = async () => {
    try {
      await signOut();
      dispatch(logout());
    } catch (error: unknown) {
      console.error('Error signing out:', getErrorMessage(error));
    }
  };

  return (
    <button
      type="button"
      title="Sign out"
      aria-label="Sign out"
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-secondary-200 dark:border-secondary-800 text-secondary-600 dark:text-secondary-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
      onClick={() => {
        void logoutHandler();
      }}
    >
      <LogOut className="h-4 w-4" />
    </button>
  );
}

export default LogoutBtn;
