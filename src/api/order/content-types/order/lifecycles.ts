/**
 * Order lifecycles – validate orderStatus values on create/update
 */

const VALID_ORDER_STATUSES = ['Processing', 'Shipped', 'Delivered', 'Cancelled'];

export default {
  beforeCreate(event: { params: { data: Record<string, unknown> } }) {
    const orderStatus = event.params.data?.orderStatus;
    if (
      orderStatus &&
      !VALID_ORDER_STATUSES.includes(orderStatus as string)
    ) {
      throw new Error(
        `Invalid orderStatus. Use: ${VALID_ORDER_STATUSES.join(', ')}`
      );
    }
    if (!orderStatus) {
      event.params.data.orderStatus = 'Processing';
    }
  },

  beforeUpdate(event: { params: { data: Record<string, unknown> } }) {
    const orderStatus = event.params.data?.orderStatus;
    if (
      orderStatus &&
      !VALID_ORDER_STATUSES.includes(orderStatus as string)
    ) {
      throw new Error(
        `Invalid orderStatus. Use: ${VALID_ORDER_STATUSES.join(', ')}`
      );
    }
  },
};
