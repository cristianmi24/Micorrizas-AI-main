import { ChevronRight } from 'lucide-react';

interface PredictionNavigationProps {
  current: string;
  onBack: () => void;
  backLabel?: string;
  shortcuts: readonly { id: string; label: string }[];
}

export default function PredictionNavigation({
  current,
  onBack,
  backLabel = 'Panel de control',
  shortcuts,
}: PredictionNavigationProps) {
  return (
    <div className="space-y-3">
      <nav aria-label="Migas de pan">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
          <li>
            <button type="button" onClick={onBack} className="rounded px-1 py-1 underline-offset-2 hover:underline">
              {backLabel}
            </button>
          </li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="text-primary">{current}</li>
        </ol>
      </nav>
      <nav aria-label="Atajos en esta pantalla" className="flex flex-wrap gap-1.5">
        {shortcuts.map(({ id, label }) => (
          <a key={id} href={`#${id}`}
            className="inline-flex min-h-8 items-center rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 text-xs font-semibold text-primary hover:bg-secondary-container">
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}
