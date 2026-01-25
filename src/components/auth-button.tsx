'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { AuthModal } from './auth-modal';

export function AuthButton() {
  const { user, logout, isLoading } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  if (isLoading) {
    return <div className="h-10 w-20 animate-pulse rounded-lg bg-white/10"></div>;
  }

  if (!user) {
    return (
      <>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-700 sm:px-6 sm:py-3"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
            />
          </svg>
          <span className="hidden sm:inline">Login</span>
        </button>
        <AuthModal isOpen={showModal} onClose={() => setShowModal(false)} />
      </>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-white transition-colors hover:bg-white/20 sm:px-4 sm:py-2.5"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-600">
          <span className="text-sm font-medium">
            {user.name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
          </span>
        </div>
        <div className="hidden flex-col items-start sm:flex">
          <span className="text-sm font-medium">{user.name || 'User'}</span>
          {user.role === 'ADMIN' && <span className="text-xs text-purple-400">Admin</span>}
        </div>
        <svg
          className={`h-4 w-4 transition-transform ${showDropdown ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {showDropdown && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setShowDropdown(false)} />
          <div className="absolute right-0 z-20 mt-2 w-56 rounded-lg border border-white/20 bg-gray-900/95 shadow-xl backdrop-blur-sm">
            <div className="border-b border-white/10 p-3">
              <p className="text-sm font-medium text-white">{user.email}</p>
              <p className="mt-1 text-xs text-gray-400">
                {user.role === 'ADMIN' ? 'Administrator' : 'User'}
              </p>
            </div>
            {user.role === 'ADMIN' && (
              <Link
                href="/admin/webcams"
                className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-white transition-colors hover:bg-white/10"
                onClick={() => setShowDropdown(false)}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                Admin Panel
              </Link>
            )}
            <Link
              href="/dashboards/my"
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-white transition-colors hover:bg-white/10"
              onClick={() => setShowDropdown(false)}
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
                />
              </svg>
              My Dashboards
            </Link>
            <button
              onClick={() => {
                logout();
                setShowDropdown(false);
                window.location.reload();
              }}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-white transition-colors hover:bg-white/10"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              Logout
            </button>
          </div>
        </>
      )}
    </div>
  );
}
