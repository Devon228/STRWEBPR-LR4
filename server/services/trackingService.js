export const TRACKING_STAGES = [
  { stage: 0, key: 'created', label: 'Заказ создан' },
  { stage: 1, key: 'reserved', label: 'Препарат зарезервирован' },
  { stage: 2, key: 'doctor_notified', label: 'Врач уведомлён о рецепте' },
  { stage: 3, key: 'courier', label: 'Курьер в пути' },
  { stage: 4, key: 'delivered', label: 'Доставлен' },
];

export function computeTracking(order, now = new Date()) {
  if (order.status === 'cancelled') {
    return {
      orderId: order._id,
      status: 'cancelled',
      stage: 0,
      progress: 0,
      stageLabel: 'Заказ отменён',
      stages: TRACKING_STAGES,
      courier: null,
      updatedAt: order.updatedAt,
    };
  }

  const base = order.doctorNotifiedAt || order.reservedAt || order.createdAt;
  const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - new Date(base).getTime()) / 1000));

  let status = order.status;
  let stage = 1;
  let progress = 25;
  let stageLabel = 'Препарат зарезервирован';
  let nextUpdateInSeconds = Math.max(0, 6 - elapsedSeconds);
  let etaMinutes = Math.max(1, Math.ceil((20 - elapsedSeconds) / 10));

  if (order.doctorNotifiedAt && elapsedSeconds < 6) {
    status = 'doctor_notified';
    stage = 2;
    progress = 50;
    stageLabel = 'Врач уведомлён о рецепте';
  } else if (elapsedSeconds >= 20) {
    status = 'delivered';
    stage = 4;
    progress = 100;
    stageLabel = 'Доставлен';
    nextUpdateInSeconds = 0;
    etaMinutes = 0;
  } else if (elapsedSeconds >= 6) {
    status = 'courier';
    stage = 3;
    progress = 70 + Math.min(25, Math.floor(((elapsedSeconds - 6) / 14) * 25));
    stageLabel = 'Курьер в пути';
    nextUpdateInSeconds = Math.max(0, 20 - elapsedSeconds);
  }

  return {
    orderId: order._id,
    status,
    stage,
    progress,
    stageLabel,
    stages: TRACKING_STAGES,
    courier: status === 'courier' ? { name: 'Курьерская служба «Здоровье+»', etaMinutes } : null,
    elapsedSeconds,
    nextUpdateInSeconds,
    updatedAt: order.updatedAt,
  };
}
