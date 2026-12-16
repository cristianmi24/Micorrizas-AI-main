import { useEffect, useState } from 'react';
import type { PredictionResult } from '../types';
import './ColonizationSummary.css';

const formatPercent = new Intl.NumberFormat('es-CO', {
  style: 'percent',
  maximumFractionDigits: 1,
});
const scale = [100, 75, 50, 25, 0];

export default function ColonizationSummary({ result }: { result: PredictionResult }) {
  const value = Math.max(0, Math.min(100, result.colonizationLevel));
  const [displayed, setDisplayed] = useState(() => (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0
  ));

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || value === 0) {
      setDisplayed(value);
      return;
    }

    let frame: number;
    let start: number | undefined;
    const animate = (time: number) => {
      start ??= time;
      const progress = Math.min((time - start) / 1100, 1);
      setDisplayed(value * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    const handleMotion = () => {
      if (motion.matches) {
        cancelAnimationFrame(frame);
        setDisplayed(value);
      }
    };
    frame = requestAnimationFrame(animate);
    motion.addEventListener('change', handleMotion);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', handleMotion);
    };
  }, [value]);

  return (
    <section id="prediction-result-summary" tabIndex={-1} className="colonization-summary scroll-mt-4" aria-labelledby="colonization-summary-label">
      <div>
        <h2 id="colonization-summary-label">Colonización micorrízica estimada</h2>
        <div className="colonization-value" aria-hidden="true">
          {formatPercent.format(displayed / 100)}
        </div>
        <span className="sr-only">{formatPercent.format(value / 100)}</span>
        <p className="colonization-category">Abundancia <strong>{result.abundanceCategory.toLowerCase()}</strong></p>
      </div>
      <div className="colonization-scale" aria-hidden="true">
        <div className="colonization-level">
          <div className="colonization-fill" style={{ height: `${displayed}%` }} />
        </div>
        <ol>{scale.map(mark => <li key={mark}>{mark}%</li>)}</ol>
      </div>
    </section>
  );
}
