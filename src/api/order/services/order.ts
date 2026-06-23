/**
 * Order service – business logic for order status management
 */

import { factories } from '@strapi/strapi';

/** Allowed order status values */
export const ORDER_STATUSES = [
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export default factories.createCoreService('api::order.order', ({ strapi }) => ({
  /**
   * Update order status (used by admin API and custom routes)
   */
  async updateStatus(documentId: string, orderStatus: OrderStatus) {
    if (!ORDER_STATUSES.includes(orderStatus)) {
      throw new Error(
        `Invalid orderStatus. Use: ${ORDER_STATUSES.join(', ')}`
      );
    }

    return strapi.documents('api::order.order').update({
      documentId,
      data: { orderStatus },
      populate: {
        items: {
          populate: {
            medicine: { populate: ['image'] },
          },
        },
        shippingOption: true,
      },
    });
  },
}));
