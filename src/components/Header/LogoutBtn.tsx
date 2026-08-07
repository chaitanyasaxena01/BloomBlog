import { useClerk } from '@clerk/clerk-react';
import { logout } from '../../store/authSlice';
import { useAppDispatch } from '../../store/store';
import { getErrorMessage } from '../../types';

function LogoutBtn() {
  const dispatch = useAppDispatch();
  const { signOut } = useClerk();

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
      className="inline-block px-6 py-2 duration-200 hover:bg-blue-100 rounded-full"
      onClick={() => {
        void logoutHandler();
      }}
    >
      Logout
    </button>
  );
}

export default LogoutBtn;
