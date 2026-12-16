import { useEffect, useRef, useState } from 'react';

// Асинхронность: XMLHttpRequest для отслеживания статуса доставки с прогрессом.
export const OrderTrackingPanel = ({ orderId, pollIntervalMs = 2000 }) => {
  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [xhrProgress, setXhrProgress] = useState(0);
  const xhrRef = useRef(null);

  useEffect(() => {
    if (!orderId) return undefined;
    let cancelled = false;
    let timer = null;
    setTracking(null);
    setError('');
    setLoading(true);

    const poll = () => {
      if (cancelled) return;
      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      xhr.open('GET', `/api/orders/${orderId}/tracking`, true);
      xhr.withCredentials = true;

      xhr.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          setXhrProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        if (cancelled) return;
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            setTracking(data.tracking);
            setError('');
            setLoading(false);
            if (data.tracking.status !== 'delivered' && data.tracking.status !== 'cancelled') {
              timer = setTimeout(poll, pollIntervalMs);
            }
          } catch {
            setError('Некорректный ответ сервера при отслеживании');
            setLoading(false);
          }
        } else {
          let message = `Ошибка отслеживания (${xhr.status})`;
          try {
            message = JSON.parse(xhr.responseText).message || message;
          } catch {
            // ignore
          }
          setError(message);
          setLoading(false);
          if (xhr.status === 429) {
            timer = setTimeout(poll, pollIntervalMs * 5);
          }
        }
      };

      xhr.onerror = () => {
        if (cancelled) return;
        setError('Ошибка сети при отслеживании доставки');
        setLoading(false);
        timer = setTimeout(poll, pollIntervalMs * 3);
      };

      xhr.send();
    };

    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (xhrRef.current) xhrRef.current.abort();
    };
  }, [orderId, pollIntervalMs]);

  if (loading && !tracking) {
    return <div className="tracking-panel">Загрузка статуса доставки...</div>;
  }
  if (error && !tracking) {
    return <div className="tracking-panel tracking-panel--error">{error}</div>;
  }
  if (!tracking) return null;

  return (
    <div className="tracking-panel">
      <div className="tracking-panel__head">
        <div>
          <strong>Доставка: {tracking.stageLabel}</strong>
          <div className="muted small">XMLHttpRequest · автообновление каждые {pollIntervalMs / 1000} с</div>
        </div>
        <span className="tracking-panel__percent">{tracking.progress}%</span>
      </div>
      <div className="progress-bar" role="progressbar" aria-valuenow={tracking.progress} aria-valuemin="0" aria-valuemax="100">
        <div className="progress-bar__fill" style={{ width: `${tracking.progress}%` }} />
      </div>
      <div className="muted small">Загрузка ответа XHR: {xhrProgress}%</div>
      <ol className="tracking-stages">
        {(tracking.stages || []).map((stage) => {
          const stateClass =
            stage.stage < tracking.stage
              ? 'tracking-stage--done'
              : stage.stage === tracking.stage
                ? 'tracking-stage--active'
                : '';
          return (
            <li key={stage.key} className={`tracking-stage ${stateClass}`.trim()}>
              {stage.label}
            </li>
          );
        })}
      </ol>
      {tracking.courier && (
        <p className="muted small">
          {tracking.courier.name} · ориентировочно {tracking.courier.etaMinutes} мин.
        </p>
      )}
      {error && <div className="form-alert form-alert--warning">{error}</div>}
    </div>
  );
};

export default OrderTrackingPanel;
