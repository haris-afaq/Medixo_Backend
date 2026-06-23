/**
 * Address controller – user-scoped delivery addresses
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::address.address', ({ strapi }) => ({
  /**
   * Fetch addresses for the authenticated user.
   * Uses Document Service directly – Strapi 5 REST rejects `user` in query filters.
   */
  async find(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to view addresses');
    }

    const addresses = await strapi.documents('api::address.address').findMany({
      filters: {
        user: { id: { $eq: user.id } },
      },
      sort: ['isDefault:desc'],
    });

    return {
      data: addresses,
      meta: {
        pagination: {
          page: 1,
          pageSize: addresses.length,
          pageCount: 1,
          total: addresses.length,
        },
      },
    };
  },

  /**
   * Create a new address for the authenticated user
   */
  async create(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to add an address');
    }

    const bodyData = ctx.request.body?.data ?? {};
    const userDocumentId = user.documentId ?? user.id;

    const created = await strapi.documents('api::address.address').create({
      data: {
        label: bodyData.label,
        street: bodyData.street,
        city: bodyData.city,
        isDefault: bodyData.isDefault ?? false,
        user: userDocumentId,
      },
    });

    return { data: created };
  },

  /**
   * Update an existing address
   */
  async update(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to update an address');
    }

    const { documentId } = ctx.params;
    const bodyData = ctx.request.body?.data ?? {};

    const updated = await strapi.documents('api::address.address').update({
      documentId,
      data: {
        label: bodyData.label,
        street: bodyData.street,
        city: bodyData.city,
        isDefault: bodyData.isDefault,
      },
    });

    return { data: updated };
  },
}));
