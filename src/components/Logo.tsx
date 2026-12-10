import { Feather } from 'lucide-react';

export interface LogoProps {
  compact?: boolean;
}

function Logo({ compact = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white shadow-sm">
        <Feather className="h-4 w-4" />
      </span>
      {!compact && (
        <span className="font-serif text-xl font-semibold tracking-tight text-secondary-900 dark:text-secondary-50">
          Bloom<span className="text-primary-600 dark:text-primary-400">Blog</span>
        </span>
      )}
    </span>
  );
}

export default Logo;
