import { useEffect, useRef, useState } from 'react';
import { CloudSun, Layers, Leaf, Sprout } from 'lucide-react';
import './PredictionLoading.css';

export default function PredictionLoading({ sampleId }: { sampleId: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const started = performance.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((performance.now() - started) / 1000));
    }, 1000);
    return () => {
      window.clearInterval(timer);
      dialog?.close();
    };
  }, []);

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const seconds = String(elapsed % 60).padStart(2, '0');

  return (
    <dialog ref={dialogRef} className="prediction-loading"
      aria-labelledby="prediction-loading-title" aria-describedby="prediction-loading-description"
      onCancel={(event) => event.preventDefault()}>
      <div className="prediction-loading-graphic" aria-hidden="true">
        <span className="prediction-loading-link" />
        <span className="prediction-loading-link" />
        <span className="prediction-loading-link" />
        <div className="prediction-loading-core"><Sprout size={33} strokeWidth={1.6} /></div>
        <div className="prediction-loading-node prediction-loading-node-soil"><Layers size={19} /></div>
        <div className="prediction-loading-node prediction-loading-node-weather"><CloudSun size={19} /></div>
        <div className="prediction-loading-node prediction-loading-node-crop"><Leaf size={19} /></div>
      </div>

      <div className="prediction-loading-copy">
        <p className="prediction-loading-sample">Muestra {sampleId}</p>
        <h2 id="prediction-loading-title">Analizando la muestra</h2>
        <p id="prediction-loading-description">El modelo está procesando los datos. El resultado aparecerá aquí cuando termine.</p>
        <p className="prediction-loading-time">
          <span>Tiempo transcurrido</span>
          <time role="timer" dateTime={`PT${elapsed}S`}>{minutes}:{seconds}</time>
        </p>
      </div>
      <div className="prediction-loading-track" aria-hidden="true"><span /></div>
    </dialog>
  );
}
