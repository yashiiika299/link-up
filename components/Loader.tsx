import { Loader2 } from 'lucide-react';

const Loader = ({ dark = false }: { dark?: boolean }) => (
  <div
    className={`flex h-screen w-full items-center justify-center ${
      dark ? 'bg-zoom-darker' : 'bg-white'
    }`}
  >
    <Loader2 className="size-10 animate-spin text-zoom-blue" />
  </div>
);

export default Loader;
