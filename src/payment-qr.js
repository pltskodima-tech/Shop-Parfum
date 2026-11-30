import qrcode from 'qrcode-generator';

window.createPaymentQrDataUrl = (payload) => {
  const qr = qrcode(0, 'M');
  qr.addData(payload, 'Byte');
  qr.make();
  return qr.createDataURL(5, 4);
};
