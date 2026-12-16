import { useSyncExternalStore } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

type ThemeMode = 'system' | 'light' | 'dark';

const options = [
  { mode: 'system', label: 'Sistema', Icon: Monitor },
  { mode: 'light', label: 'Claro', Icon: Sun },
  { mode: 'dark', label: 'Oscuro', Icon: Moon },
] as const;

declare global {
  interface Window {
    micorrizasTheme: {
      getMode: () => ThemeMode;
      setMode: (mode: ThemeMode) => void;
      subscribe: (listener: () => void) => () => void;
    };
  }
}

export default function ThemeSelector() {
  const theme = window.micorrizasTheme;
  const mode = useSyncExternalStore(theme.subscribe, theme.getMode);

  return (
    <div className="theme-selector" role="group" aria-label="Tema">
      {options.map(({ mode: option, label, Icon }) => (
        <button key={option} type="button" title={label} aria-label={label}
          aria-pressed={mode === option} onClick={() => theme.setMode(option)}>
          <Icon size={17} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
