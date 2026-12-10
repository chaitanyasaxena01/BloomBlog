import { SignUp } from '@clerk/clerk-react';
import { Link, useNavigate } from 'react-router-dom';
import Container from './container/Container';
import Logo from './Logo';
import { useSession } from '../lib/sessionContext';

function Signup() {
  const { isDemo, signInDemo } = useSession();
  const navigate = useNavigate();

  return (
    <div className="py-12">
      <Container>
        <div className="mx-auto w-full max-w-md rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-8 shadow-sm">
          <div className="mb-5 flex justify-center">
            <Logo />
          </div>
          <h1 className="text-center font-serif text-2xl font-semibold text-secondary-900 dark:text-secondary-50">
            Start your publication
          </h1>
          <p className="mt-2 text-center text-sm text-secondary-500 dark:text-secondary-400">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-primary-600 dark:text-primary-400 hover:underline"
            >
              Sign in
            </Link>
          </p>

          {isDemo ? (
            <div className="mt-6 space-y-4">
              <p className="rounded-xl bg-primary-50 dark:bg-primary-950/60 p-4 text-sm text-primary-800 dark:text-primary-200">
                Running in local Demo Studio mode. Enter the studio immediately as the demo author.
              </p>
              <button
                type="button"
                onClick={() => {
                  signInDemo?.();
                  navigate('/add-post');
                }}
                className="w-full rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition-colors"
              >
                Enter Demo Studio as Maya Lin
              </button>
            </div>
          ) : (
            <div className="mt-6">
              <SignUp
                routing="path"
                path="/signup"
                redirectUrl="/dashboard"
                afterSignUpUrl="/dashboard"
                appearance={{
                  elements: {
                    formButtonPrimary:
                      'bg-primary-600 hover:bg-primary-700 text-sm normal-case',
                    card: 'bg-transparent shadow-none',
                    headerTitle: 'hidden',
                    headerSubtitle: 'hidden',
                  },
                  layout: {
                    socialButtonsPlacement: 'bottom',
                    showOptionalFields: false,
                  },
                }}
              />
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}

export default Signup;
