/**
 * Promo code controller – validates and calculates discounts
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::promo-code.promo-code', ({ strapi }) => ({
  /**
   * Validate a promo code and return the calculated discount amount
   */
  async applyPromo(ctx) {
    const { code, subtotal } = ctx.request.body;

    if (!code || subtotal === undefined) {
      return ctx.badRequest('Promo code and subtotal are required');
    }

    const promoCodes = await strapi.documents('api::promo-code.promo-code').findMany({
      filters: {
        code: { $eq: code },
        isActive: { $eq: true },
      },
    });

    if (promoCodes.length === 0) {
      return ctx.notFound('Invalid or expired promo code');
    }

    const promo = promoCodes[0];
    const subtotalNum = parseFloat(subtotal);
    let discountAmount = 0;

    const discountValue = Number(promo.discountValue);
    if (promo.discountType === 'percentage') {
      discountAmount = (subtotalNum * discountValue) / 100;
    } else {
      discountAmount = discountValue;
    }

    // Discount cannot exceed subtotal
    discountAmount = Math.min(discountAmount, subtotalNum);

    return {
      data: {
        code: promo.code,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        discountAmount: parseFloat(discountAmount.toFixed(2)),
        message: 'Promo code applied successfully',
      },
    };
  },
}));
