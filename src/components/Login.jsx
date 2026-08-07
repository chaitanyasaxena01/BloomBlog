import React from 'react'
import { SignIn } from '@clerk/clerk-react'
import { Link } from 'react-router-dom'
import Container from './container/Container'
import Logo from './Logo'

function Login() {
  return (
    <div className="py-8">
      <Container>
        <div className="flex items-center justify-center">
          <div className="mx-auto w-full max-w-lg bg-gray-100 rounded-xl p-10 border border-black/10">
            <div className="mb-4 flex justify-center">
              <Logo />
            </div>
            <h2 className="text-center text-2xl font-bold leading-tight">
              Sign in to your account
            </h2>
            <p className="mt-2 text-center text-base text-black/60">
              Don&apos;t have an account?&nbsp;
              <Link
                to="/signup"
                className="font-medium text-primary-600 transition-all duration-200 hover:underline"
              >
                Sign Up
              </Link>
            </p>
            <SignIn
              routing="path"
              path="/login"
              redirectUrl="/dashboard"
              afterSignInUrl="/dashboard"
              appearance={{
                elements: {
                  formButtonPrimary:
                    'bg-blue-500 hover:bg-blue-600 text-sm normal-case',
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
        </div>
      </Container>
    </div>
  )
}

export default Login
