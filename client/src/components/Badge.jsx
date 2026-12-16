// Стрелочный презентационный компонент с значением по умолчанию для props.
export const Badge = ({ children, color = 'blue', className = '' }) => (
  <span className={`badge badge-${color} ${className}`.trim()}>{children}</span>
);

export default Badge;
