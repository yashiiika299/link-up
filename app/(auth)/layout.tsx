import { ReactNode } from 'react';

import ZoomLogo from '@/components/ZoomLogo';

const AuthLayout = ({ children }: { children: ReactNode }) => (
  <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-zoom-bg px-4 py-10">
    <ZoomLogo />
    {children}
  </main>
);

export default AuthLayout;
