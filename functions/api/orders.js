function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let order;
  try {
    order = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  if (!order || typeof order !== 'object' || Array.isArray(order)) {
    return jsonResponse({ error: 'Invalid order' }, 400);
  }

  const customerEmail = typeof order.customerEmail === 'string' ? order.customerEmail.trim() : '';
  const deliveryAddress = typeof order.deliveryAddress === 'string' ? order.deliveryAddress.trim() : '';
  const orderItemsText = typeof order.orderItemsText === 'string' ? order.orderItemsText.trim() : '';
  const honeypot = typeof order.website === 'string' ? order.website.trim() : '';

  if (honeypot) return jsonResponse({ error: 'Invalid order' }, 400);
  if (customerEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return jsonResponse({ error: 'Enter a valid email address' }, 400);
  }
  if (deliveryAddress.length < 5 || deliveryAddress.length > 300) {
    return jsonResponse({ error: 'Enter a valid delivery address' }, 400);
  }
  if (!orderItemsText || orderItemsText.length > 12000) {
    return jsonResponse({ error: 'Invalid order details' }, 400);
  }

  const apiKey = env.RESEND_API_KEY;
  const sender = env.ORDER_FROM_EMAIL;
  const recipient = env.ORDER_EMAIL;
  if (!apiKey || !sender || !recipient) {
    return jsonResponse({ error: 'Email service is not configured' }, 503);
  }

  const emailText = [
    'Новый заказ ESSENS:',
    `Email покупателя: ${customerEmail}`,
    `Адрес доставки: ${deliveryAddress}`,
    '',
    orderItemsText
  ].join('\n');

  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: customerEmail,
        subject: 'Новый заказ ESSENS',
        text: emailText
      })
    });
  } catch (error) {
    console.error('Resend request failed:', error);
    return jsonResponse({ error: 'Email service is unavailable' }, 502);
  }

  if (!response.ok) {
    console.error('Resend rejected order email with status:', response.status);
    return jsonResponse({ error: 'Email service rejected the order' }, 502);
  }

  return jsonResponse({ ok: true });
}
