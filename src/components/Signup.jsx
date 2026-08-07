import React from 'react'
import { SignUp } from '@clerk/clerk-react'
import { Link } from 'react-router-dom'
import Container from './container/Container.jsx'
import Logo from './Logo'

function Signup() {
  return (
    <div className="py-8">
      <Container>
        <div className="flex items-center justify-center">
          <div className="mx-auto w-full max-w-lg bg-gray-100 rounded-xl p-10 border border-black/10">
            <div className="mb-4 flex justify-center">
              <Logo />
            </div>
            <h2 className="text-center text-2xl font-bold leading-tight">
              Create your account
            </h2>
            <p className="mt-2 text-center text-base text-black/60">
              Already have an account?&nbsp;
              <Link
                to="/login"
                className="font-medium text-primary-600 transition-all duration-200 hover:underline"
              >
                Sign In
              </Link>
            </p>
            <SignUp
              routing="path"
              path="/signup"
              redirectUrl="/dashboard"
              afterSignUpUrl="/dashboard"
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

export default Signup
