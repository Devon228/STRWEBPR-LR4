import { ordersApi } from '../api/pharmacyApi.js';

// Цепочка Promise для рецептурного заказа:
// проверка рецепта → резервирование препарата → уведомление врача.
// Каждый следующий шаг зависит от результата предыдущего (prescriptionId, order._id).
export function placeOrderChain({
  medication,
  quantity,
  customerName,
  phone,
  deliveryAddress,
  prescriptionText,
  onStep = () => {},
}) {
  const items = [{ medication: medication._id, quantity }];
  const isPrescription = Boolean(medication.prescriptionRequired);

  let chain;
  if (isPrescription) {
    onStep({ key: 'prescription', label: 'Проверка рецепта', status: 'active' });
    chain = ordersApi
      .checkPrescription({ prescriptionText, patientName: customerName, doctorName: '' })
      .then((prescriptionData) => {
        onStep({ key: 'prescription', label: 'Проверка рецепта', status: 'done' });
        onStep({ key: 'reserve', label: 'Резервирование препарата', status: 'active' });
        return ordersApi.reserve({
          items,
          customerName,
          phone,
          deliveryAddress,
          prescriptionId: prescriptionData.prescription.id,
        });
      });
  } else {
    onStep({ key: 'reserve', label: 'Резервирование препарата', status: 'active' });
    chain = ordersApi.reserve({ items, customerName, phone, deliveryAddress });
  }

  return chain
    .then((reserveData) => {
      onStep({ key: 'reserve', label: 'Резервирование препарата', status: 'done' });
      if (isPrescription) {
        onStep({ key: 'doctor', label: 'Уведомление врача', status: 'active' });
        return ordersApi.notifyDoctor(reserveData.order._id).then((notifyData) => {
          onStep({ key: 'doctor', label: 'Уведомление врача', status: 'done' });
          return notifyData.order;
        });
      }
      return reserveData.order;
    })
    .then((order) => {
      onStep({ key: 'done', label: 'Заказ оформлен', status: 'done' });
      return order;
    });
}
