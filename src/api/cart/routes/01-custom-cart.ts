/**
 * Custom cart routes – clear entire cart for logged-in user
 */

export default {
  routes: [
    {
      method: 'DELETE',
      path: '/carts/clear',
      handler: 'cart.clearCart',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
