'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AddWebcamButton } from '@/components/add-webcam-button';
import { AuthButton } from '@/components/auth-button';

export function Header() {
    const pathname = usePathname();

    const isActive = (path: string) => {
        if (path === '/') {
            return pathname === '/';
        }
        return pathname.startsWith(path);
    };

    return (
        <header className="sticky top-0 z-50 border-b border-white/10 bg-black/20 backdrop-blur-xl">
            <div className="container mx-auto px-4 py-4 sm:py-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    {/* Logo and Title */}
                    <div className="flex items-center gap-6">
                        <Link href="/" className="group">
                            <h1 className="mb-1 text-2xl font-bold text-white transition-colors group-hover:text-purple-300 sm:text-3xl">
                                Webcam Archives
                            </h1>
                            <p className="hidden text-sm text-gray-300 sm:block">
                                Monitor and archive webcam snapshots
                            </p>
                        </Link>

                        {/* Navigation */}
                        <nav className="hidden md:flex md:items-center md:gap-4">
                            <Link
                                href="/"
                                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive('/')
                                        ? 'bg-purple-600 text-white'
                                        : 'text-gray-300 hover:bg-white/10 hover:text-white'
                                    }`}
                            >
                                Home
                            </Link>
                            <Link
                                href="/dashboards"
                                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive('/dashboards')
                                        ? 'bg-purple-600 text-white'
                                        : 'text-gray-300 hover:bg-white/10 hover:text-white'
                                    }`}
                            >
                                Dashboards
                            </Link>
                        </nav>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        {/* Mobile navigation */}
                        <Link
                            href="/dashboards"
                            className="rounded-lg bg-purple-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-700 md:hidden"
                        >
                            Browse Dashboards
                        </Link>

                        <AddWebcamButton />
                        <AuthButton />
                    </div>
                </div>
            </div>
        </header>
    );
}
