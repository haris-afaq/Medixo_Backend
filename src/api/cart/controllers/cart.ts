/**
 * Cart controller – handles user-scoped cart operations
 */

import { factories } from '@strapi/strapi';

/** Resolve medicine documentId from numeric id or documentId string */
const resolveMedicineDocumentId = async (
  strapi: any,
  medicineRef: string | number | { connect?: (string | number)[] }
): Promise<string | null> => {
  if (typeof medicineRef === 'string') {
    return medicineRef;
  }

  if (typeof medicineRef === 'number') {
    const medicine = await strapi.documents('api::medicine.medicine').findFirst({
      filters: { id: { $eq: medicineRef } },
    });
    if (medicine?.documentId) return medicine.documentId;

    const row = await strapi.db.query('api::medicine.medicine').findOne({
      where: { id: medicineRef },
    });
    return row?.documentId ?? null;
  }

  if (medicineRef?.connect?.[0]) {
    const ref = medicineRef.connect[0];
    if (typeof ref === 'string') return ref;
    const medicine = await strapi.documents('api::medicine.medicine').findFirst({
      filters: { id: { $eq: ref } },
    });
    return medicine?.documentId ?? null;
  }

  return null;
};

/** Build standard pagination meta for document service results */
const buildMeta = (total: number) => ({
  pagination: {
    page: 1,
    pageSize: total,
    pageCount: 1,
    total,
  },
});

export default factories.createCoreController('api::cart.cart', ({ strapi }) => ({
  /**
   * Fetch cart items for the authenticated user only.
   * Uses Document Service directly – Strapi 5 REST rejects `user` in query filters.
   */
  async find(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to view your cart');
    }

    const cartItems = await strapi.documents('api::cart.cart').findMany({
      filters: {
        user: { id: { $eq: user.id } },
      },
      populate: {
        medicine: { populate: ['image', 'category'] },
      },
    });

    return {
      data: cartItems,
      meta: buildMeta(cartItems.length),
    };
  },

  /**
   * Add item to cart – attaches current user and merges duplicate medicines
   */
  async create(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to add items to cart');
    }

    const bodyData = ctx.request.body?.data ?? {};
    const quantity = bodyData.quantity ?? 1;

    const medicineDocumentId = await resolveMedicineDocumentId(strapi, bodyData.medicine);
    if (!medicineDocumentId) {
      return ctx.badRequest('Invalid medicine reference');
    }

    const userDocumentId = user.documentId ?? user.id;

    const existingItems = await strapi.documents('api::cart.cart').findMany({
      filters: {
        user: { id: { $eq: user.id } },
        medicine: { documentId: { $eq: medicineDocumentId } },
      },
    });

    if (existingItems.length > 0) {
      const existing = existingItems[0];
      const updated = await strapi.documents('api::cart.cart').update({
        documentId: existing.documentId,
        data: {
          quantity: (existing.quantity ?? 0) + quantity,
        },
        populate: {
          medicine: { populate: ['image', 'category'] },
        },
      });
      return { data: updated };
    }

    const created = await strapi.documents('api::cart.cart').create({
      data: {
        quantity,
        medicine: medicineDocumentId,
        user: userDocumentId,
      },
      populate: {
        medicine: { populate: ['image', 'category'] },
      },
    });

    return { data: created };
  },

  /**
   * Update cart item quantity for the authenticated user
   */
  async update(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to update cart items');
    }

    const { documentId } = ctx.params;
    const { quantity } = ctx.request.body?.data ?? {};

    const updated = await strapi.documents('api::cart.cart').update({
      documentId,
      data: { quantity },
      populate: {
        medicine: { populate: ['image', 'category'] },
      },
    });

    return { data: updated };
  },

  /**
   * Remove a single item from the cart
   */
  async delete(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to remove cart items');
    }

    const { documentId } = ctx.params;
    await strapi.documents('api::cart.cart').delete({ documentId });
    return { data: { documentId } };
  },

  /**
   * Clear all cart items for the authenticated user
   */
  async clearCart(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to clear your cart');
    }

    const cartItems = await strapi.documents('api::cart.cart').findMany({
      filters: {
        user: { id: { $eq: user.id } },
      },
    });

    for (const item of cartItems) {
      await strapi.documents('api::cart.cart').delete({
        documentId: item.documentId,
      });
    }

    return { data: { message: 'Cart cleared successfully', count: cartItems.length } };
  },
}));
