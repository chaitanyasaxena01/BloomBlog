import { Container, Logo, LogoutBtn } from '../index';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../store/store';

interface NavItem {
  name: string;
  slug: string;
  active: boolean;
}

function Header() {
  const authStatus = useAppSelector((state) => state.auth.status);
  const navigate = useNavigate();

  const navItems: NavItem[] = [
    { name: 'Home', slug: '/', active: true },
    { name: 'Login', slug: '/login', active: !authStatus },
    { name: 'Signup', slug: '/signup', active: !authStatus },
    { name: 'All Posts', slug: '/all-posts', active: authStatus },
    { name: 'Add Post', slug: '/add-post', active: authStatus },
    { name: 'Dashboard', slug: '/dashboard', active: authStatus },
  ];

  return (
    <header className="py-4 shadow-md bg-white sticky top-0 z-50">
      <Container>
        <nav className="flex items-center justify-between">
          <div className="flex items-center">
            <Link to="/" className="transition-transform hover:scale-105">
              <Logo width="70px" />
            </Link>
          </div>
          <ul className="flex items-center space-x-1 flex-wrap justify-end">
            {navItems.map((item) =>
              item.active ? (
                <li key={item.name}>
                  <button
                    type="button"
                    onClick={() => navigate(item.slug)}
                    className="inline-block px-4 py-2 font-medium text-secondary-700 transition-all duration-200 hover:bg-primary-50 hover:text-primary-600 rounded-lg"
                  >
                    {item.name}
                  </button>
                </li>
              ) : null
            )}
            {authStatus && (
              <li>
                <LogoutBtn />
              </li>
            )}
          </ul>
        </nav>
      </Container>
    </header>
  );
}

export default Header;
