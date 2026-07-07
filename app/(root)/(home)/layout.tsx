import { ReactNode } from 'react';
import { Metadata } from 'next';

import TopNav from '@/components/TopNav';

export const metadata: Metadata = {
  title: 'Link-Up',
  description: 'One platform to connect — video conferencing web app',
};

const HomeLayout = ({ children }: { children: ReactNode }) => {
  return (
    <main className="relative min-h-screen bg-white">
      <TopNav />
      <section className="mx-auto w-full max-w-6xl px-4 pb-16 pt-24 sm:px-8">
        {children}
      </section>
    </main>
  );
};

export default HomeLayout;
