'use client';

import { AuthProvider } from '@/contexts/auth-context';
import { ServiceWorkerRegister } from './service-worker-register';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ServiceWorkerRegister />
      {children}
    </AuthProvider>
  );
}
