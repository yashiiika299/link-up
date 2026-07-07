import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Link-Up wordmark, styled after Zoom's logo treatment. */
const ZoomLogo = ({
  className,
  withWordmark = true,
}: {
  className?: string;
  withWordmark?: boolean;
}) => {
  return (
    <Link href="/" className={cn('flex items-center gap-2', className)}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-zoom-blue">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3 7.5C3 6.12 4.12 5 5.5 5H13c1.38 0 2.5 1.12 2.5 2.5v9c0 1.38-1.12 2.5-2.5 2.5H5.5A2.5 2.5 0 0 1 3 16.5v-9Z"
            fill="white"
          />
          <path
            d="M17 10.2 20.4 7.6c.66-.5 1.6-.03 1.6.79v7.22c0 .82-.94 1.29-1.6.79L17 13.8v-3.6Z"
            fill="white"
          />
        </svg>
      </span>
      {withWordmark && (
        <span className="text-2xl font-bold tracking-tight text-zoom-blue">
          Link-Up
        </span>
      )}
    </Link>
  );
};

export default ZoomLogo;
