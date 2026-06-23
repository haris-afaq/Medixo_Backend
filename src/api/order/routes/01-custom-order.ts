/**
 * Custom order routes – user orders list and status update
 */

export default {
  routes: [
    {
      method: 'GET',
      path: '/orders/my',
      handler: 'order.findMyOrders',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'PATCH',
      path: '/orders/:documentId/status',
      handler: 'order.updateStatus',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
