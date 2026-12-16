import { useEffect, useRef } from 'react';
import { CloudSun, Layers, Leaf, Sprout } from 'lucide-react';
import './PredictionLoading.css';

export default function PredictionLoading({ sampleId }: { sampleId: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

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
      </div>
      <div className="prediction-loading-track" aria-hidden="true"><span /></div>
    </dialog>
  );
}
