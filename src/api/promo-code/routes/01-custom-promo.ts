/**
 * Custom promo code routes – apply promo and calculate discount
 */

export default {
  routes: [
    {
      method: 'POST',
      path: '/promo-codes/apply',
      handler: 'promo-code.applyPromo',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
