import { ReactNode } from 'react';

const RootLayout = ({ children }: Readonly<{ children: ReactNode }>) => {
  // Stream's video client is created per-meeting (see app/(root)/meeting/[id]),
  // so no global provider is needed here anymore.
  return <main>{children}</main>;
};

export default RootLayout;
