/**
 * Sends a new-order notification email to the Medixo admin.
 */

import type { Core } from '@strapi/strapi';

type OrderItem = {
  quantity?: number;
  price?: number | string;
  medicine?: { name?: string };
};

type OrderRecord = {
  orderId?: string;
  orderDate?: string | Date;
  orderStatus?: string;
  subtotal?: number | string;
  shippingFee?: number | string;
  discount?: number | string;
  totalAmount?: number | string;
  paymentMethod?: string;
  deliveryAddressLabel?: string;
  deliveryAddress?: string;
  promoCode?: string;
  items?: OrderItem[];
  shippingOption?: { name?: string; deliveryTime?: string; price?: number | string };
};

type CustomerInfo = {
  email?: string;
  username?: string;
};

const formatMoney = (value: number | string | undefined) => {
  const num = Number(value ?? 0);
  return `$${num.toFixed(2)}`;
};

const formatDate = (value: string | Date | undefined) => {
  if (!value) return new Date().toLocaleString();
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
};

const buildItemsText = (items: OrderItem[] = []) => {
  if (!items.length) return 'No items';

  return items
    .map((item, index) => {
      const name = item.medicine?.name ?? 'Medicine';
      const qty = item.quantity ?? 1;
      const price = formatMoney(item.price);
      return `${index + 1}. ${name} — Qty: ${qty} — Price: ${price}`;
    })
    .join('\n');
};

const buildItemsHtml = (items: OrderItem[] = []) => {
  if (!items.length) {
    return '<tr><td colspan="3">No items</td></tr>';
  }

  return items
    .map((item) => {
      const name = item.medicine?.name ?? 'Medicine';
      const qty = item.quantity ?? 1;
      const price = formatMoney(item.price);
      return `<tr>
        <td style="padding:8px;border:1px solid #e5e7eb;">${name}</td>
        <td style="padding:8px;border:1px solid #e5e7eb;text-align:center;">${qty}</td>
        <td style="padding:8px;border:1px solid #e5e7eb;text-align:right;">${price}</td>
      </tr>`;
    })
    .join('');
};

const buildOrderEmailContent = (order: OrderRecord, customer: CustomerInfo) => {
  const customerName = customer.username ?? 'Customer';
  const customerEmail = customer.email ?? 'N/A';
  const shippingName = order.shippingOption?.name ?? 'N/A';
  const shippingTime = order.shippingOption?.deliveryTime ?? '';
  const shippingPrice = order.shippingOption?.price
    ? formatMoney(order.shippingOption.price)
    : formatMoney(order.shippingFee);

  const text = `New order placed on Medixo

Order ID: ${order.orderId}
Order Date: ${formatDate(order.orderDate)}
Status: ${order.orderStatus ?? 'Processing'}

Customer
--------
Name: ${customerName}
Email: ${customerEmail}

Items
-----
${buildItemsText(order.items)}

Payment: ${order.paymentMethod ?? 'N/A'}
Delivery (${order.deliveryAddressLabel ?? 'Address'}): ${order.deliveryAddress ?? 'N/A'}
Shipping: ${shippingName}${shippingTime ? ` (${shippingTime})` : ''} — ${shippingPrice}
Promo Code: ${order.promoCode ?? 'None'}

Subtotal: ${formatMoney(order.subtotal)}
Shipping Fee: ${formatMoney(order.shippingFee)}
Discount: ${formatMoney(order.discount)}
Total: ${formatMoney(order.totalAmount)}
`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111827;">
      <h2 style="color:#0d9488;">New Medixo Order</h2>
      <p>A customer has placed a new order. Details are below.</p>

      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <tr><td style="padding:6px 0;"><strong>Order ID</strong></td><td>${order.orderId ?? ''}</td></tr>
        <tr><td style="padding:6px 0;"><strong>Order Date</strong></td><td>${formatDate(order.orderDate)}</td></tr>
        <tr><td style="padding:6px 0;"><strong>Status</strong></td><td>${order.orderStatus ?? 'Processing'}</td></tr>
        <tr><td style="padding:6px 0;"><strong>Customer</strong></td><td>${customerName} (${customerEmail})</td></tr>
        <tr><td style="padding:6px 0;"><strong>Payment</strong></td><td>${order.paymentMethod ?? 'N/A'}</td></tr>
        <tr><td style="padding:6px 0;"><strong>Delivery</strong></td><td>${order.deliveryAddressLabel ?? 'Address'}: ${order.deliveryAddress ?? 'N/A'}</td></tr>
        <tr><td style="padding:6px 0;"><strong>Shipping</strong></td><td>${shippingName}${shippingTime ? ` — ${shippingTime}` : ''} (${shippingPrice})</td></tr>
        <tr><td style="padding:6px 0;"><strong>Promo Code</strong></td><td>${order.promoCode ?? 'None'}</td></tr>
      </table>

      <h3>Order Items</h3>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#f3f4f6;">
            <th style="padding:8px;border:1px solid #e5e7eb;text-align:left;">Medicine</th>
            <th style="padding:8px;border:1px solid #e5e7eb;">Qty</th>
            <th style="padding:8px;border:1px solid #e5e7eb;text-align:right;">Price</th>
          </tr>
        </thead>
        <tbody>
          ${buildItemsHtml(order.items)}
        </tbody>
      </table>

      <table style="width:100%;margin-top:20px;">
        <tr><td style="padding:4px 0;">Subtotal</td><td style="text-align:right;">${formatMoney(order.subtotal)}</td></tr>
        <tr><td style="padding:4px 0;">Shipping Fee</td><td style="text-align:right;">${formatMoney(order.shippingFee)}</td></tr>
        <tr><td style="padding:4px 0;">Discount</td><td style="text-align:right;">${formatMoney(order.discount)}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold;font-size:18px;">Total</td><td style="text-align:right;font-weight:bold;font-size:18px;">${formatMoney(order.totalAmount)}</td></tr>
      </table>
    </div>
  `;

  return { text, html };
};

const resolveAdminEmail = async (strapi: Core.Strapi) => {
  const fromEnv = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (fromEnv) return fromEnv;

  const admin = await strapi.db.query('admin::user').findOne({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });

  return admin?.email ?? null;
};

export const sendAdminOrderEmail = async (
  strapi: Core.Strapi,
  order: OrderRecord,
  customer: CustomerInfo
) => {
  const adminEmail = await resolveAdminEmail(strapi);

  if (!adminEmail) {
    strapi.log.warn(
      '[order-email] No admin email found. Set ADMIN_NOTIFICATION_EMAIL in .env'
    );
    return;
  }

  const { text, html } = buildOrderEmailContent(order, customer);

  await strapi.plugin('email').service('email').send({
    to: adminEmail,
    subject: `New Medixo Order — ${order.orderId ?? 'Order'}`,
    text,
    html,
  });

  strapi.log.info(`[order-email] Notification sent to ${adminEmail}`);
};
