'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Calendar,
  Home,
  Menu,
  PlaySquare,
  Search,
  UserSquare2,
} from 'lucide-react';

import { useClerk } from '@clerk/nextjs';

import ZoomLogo from './ZoomLogo';
import { useUser } from '@/poviders/UserProvider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from './ui/sheet';

const tabs = [
  { label: 'Home', route: '/', icon: Home, match: ['/'] },
  {
    label: 'Meetings',
    route: '/upcoming',
    icon: Calendar,
    match: ['/upcoming', '/previous'],
  },
  {
    label: 'Personal Room',
    route: '/personal-room',
    icon: UserSquare2,
    match: ['/personal-room'],
  },
  {
    label: 'Recordings',
    route: '/recordings',
    icon: PlaySquare,
    match: ['/recordings'],
  },
];

const TopNav = () => {
  const pathname = usePathname();
  const { user } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const { toast } = useToast();

  const initials = (user?.full_name ?? 'U')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const placeholder = (feature: string) => () =>
    toast({ title: `${feature} is not part of this demo` });

  return (
    <nav className="fixed top-0 z-50 flex h-16 w-full items-center justify-between border-b border-zoom-border bg-white px-4 lg:px-6">
      <ZoomLogo />

      {/* Center tabs — Zoom desktop client style (stacked icon + label) */}
      <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 md:flex">
        {tabs.map((tab) => {
          const isActive = tab.match.includes(pathname);
          return (
            <Link
              key={tab.label}
              href={tab.route}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-lg px-4 py-1.5 text-zoom-sub hover:bg-zoom-bg',
                isActive && 'font-semibold text-zoom-blue',
              )}
            >
              <tab.icon className="size-5" />
              <span className="text-xs">{tab.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        {/* Search placeholder */}
        <button
          onClick={placeholder('Search')}
          className="hidden h-9 w-56 items-center gap-2 rounded-md border border-zoom-border px-3 text-sm text-zoom-sub hover:border-zoom-blue lg:flex"
        >
          <Search className="size-4" />
          Search
        </button>

        {/* Profile dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger className="ml-1 flex size-9 items-center justify-center overflow-hidden rounded-full bg-zoom-blue text-sm font-semibold text-white">
            {user?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatar_url} alt={user.full_name} className="size-full object-cover" />
            ) : (
              initials
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>
              <p className="text-sm font-semibold text-zoom-text">
                {user?.full_name}
              </p>
              <p className="text-xs font-normal text-zoom-sub">{user?.email}</p>
              <span className="mt-1 inline-block rounded bg-zoom-blue-light px-1.5 py-0.5 text-[11px] font-medium text-zoom-blue">
                BASIC
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => openUserProfile()}>
              My Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => signOut({ redirectUrl: '/sign-in' })}
            >
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Mobile menu */}
        <Sheet>
          <SheetTrigger className="flex size-9 items-center justify-center rounded-md text-zoom-sub hover:bg-zoom-bg md:hidden">
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent side="left" className="bg-white">
            <ZoomLogo />
            <div className="mt-8 flex flex-col gap-1">
              {tabs.map((tab) => {
                const isActive = tab.match.includes(pathname);
                return (
                  <Link
                    key={tab.label}
                    href={tab.route}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-4 py-3 text-zoom-text hover:bg-zoom-bg',
                      isActive && 'bg-zoom-blue-light font-semibold text-zoom-blue',
                    )}
                  >
                    <tab.icon className="size-5" />
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
};

export default TopNav;
