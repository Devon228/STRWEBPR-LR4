import { useEffect, useState } from 'react';
import { formatDateTime, formatUtc, getUserTimeZone } from '../utils/date.js';

// Стрелочный функциональный компонент: таймзона и текущая дата пользователя.
export const TimezonePanel = ({ className = '' }) => {
  const [now, setNow] = useState(() => new Date());
  const timeZone = getUserTimeZone();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className={`timezone-panel ${className}`.trim()} aria-label="Часовой пояс и текущая дата пользователя">
      <h3 className="timezone-panel__title">Ваше время</h3>
      <dl className="timezone-panel__list">
        <div>
          <dt>Часовой пояс</dt>
          <dd>{timeZone}</dd>
        </div>
        <div>
          <dt>Локальная дата и время</dt>
          <dd>{formatDateTime(now, timeZone)}</dd>
        </div>
        <div>
          <dt>UTC</dt>
          <dd>{formatUtc(now)}</dd>
        </div>
      </dl>
    </section>
  );
};

export default TimezonePanel;
