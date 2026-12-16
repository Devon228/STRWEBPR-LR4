import { formatDateTime, formatUtc, getUserTimeZone } from '../utils/date.js';

// Показывает любую дату сразу в двух часовых поясах: пользователя и UTC.
export const DualDate = ({ date, label = 'Дата', timeZone = getUserTimeZone(), className = '' }) => {
  if (!date) return null;
  return (
    <span className={`dual-date ${className}`.trim()}>
      <span className="dual-date__label">{label}:</span>{' '}
      <span className="dual-date__local" title={`Часовой пояс: ${timeZone}`}>
        {formatDateTime(date, timeZone)}
      </span>{' '}
      <span className="dual-date__utc">(UTC: {formatUtc(date)})</span>
    </span>
  );
};

export default DualDate;
