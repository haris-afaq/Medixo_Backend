import type { Core } from '@strapi/strapi';

/**
 * Bootstrap permissions and seed default data for cart/order/checkout APIs
 */
export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    /**
     * Admin order updates: only allow scalar field changes (especially status).
     * Strip user + items so Content Manager save does not break relations.
     */
    strapi.documents.use(async (context, next) => {
      if (context.uid === 'api::order.order' && context.action === 'update') {
        const data = context.params?.data as Record<string, any> | undefined;
        if (data) {
          delete data.user;
          delete data.items;
          delete data.shippingOption;
        }
      }
      return next();
    });
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // Default empty orderStatus values (field renamed from `status` to avoid Strapi CM conflict)
    try {
      const knex = strapi.db.connection;
      const hasOrderStatusColumn = await knex.schema.hasColumn(
        'orders',
        'order_status'
      );

      if (hasOrderStatusColumn) {
        await knex('orders')
          .whereNull('order_status')
          .orWhere('order_status', '')
          .update({ order_status: 'Processing' });
      }
    } catch (error) {
      strapi.log.warn('Order status default migration skipped:', error);
    }

    // Enable authenticated role permissions for new content types
    const authenticatedRole = await strapi
      .query('plugin::users-permissions.role')
      .findOne({ where: { type: 'authenticated' } });

    if (authenticatedRole) {
      const permissions = [
        // Cart permissions
        { action: 'api::cart.cart.find', enabled: true },
        { action: 'api::cart.cart.findOne', enabled: true },
        { action: 'api::cart.cart.create', enabled: true },
        { action: 'api::cart.cart.update', enabled: true },
        { action: 'api::cart.cart.delete', enabled: true },
        { action: 'api::cart.cart.clearCart', enabled: true },
        // Order permissions
        { action: 'api::order.order.find', enabled: true },
        { action: 'api::order.order.findOne', enabled: true },
        { action: 'api::order.order.create', enabled: true },
        { action: 'api::order.order.findMyOrders', enabled: true },
        // order.update + updateStatus are admin-only (Content Manager / API token)
        { action: 'api::order.order.update', enabled: false },
        { action: 'api::order.order.updateStatus', enabled: false },
        // Address permissions
        { action: 'api::address.address.find', enabled: true },
        { action: 'api::address.address.findOne', enabled: true },
        { action: 'api::address.address.create', enabled: true },
        { action: 'api::address.address.update', enabled: true },
        // Shipping & promo – read for checkout
        { action: 'api::shipping-option.shipping-option.find', enabled: true },
        { action: 'api::shipping-option.shipping-option.findOne', enabled: true },
        { action: 'api::promo-code.promo-code.applyPromo', enabled: true },
      ];

      for (const perm of permissions) {
        const existing = await strapi
          .query('plugin::users-permissions.permission')
          .findOne({
            where: {
              action: perm.action,
              role: authenticatedRole.id,
            },
          });

        if (existing) {
          await strapi.query('plugin::users-permissions.permission').update({
            where: { id: existing.id },
            data: { enabled: true },
          });
        } else {
          await strapi.query('plugin::users-permissions.permission').create({
            data: {
              action: perm.action,
              role: authenticatedRole.id,
              enabled: true,
            },
          });
        }
      }
    }

    // Enable public read for shipping options (checkout display)
    const publicRole = await strapi
      .query('plugin::users-permissions.role')
      .findOne({ where: { type: 'public' } });

    if (publicRole) {
      const publicPermissions = [
        { action: 'api::shipping-option.shipping-option.find', enabled: true },
        { action: 'api::shipping-option.shipping-option.findOne', enabled: true },
      ];

      for (const perm of publicPermissions) {
        const existing = await strapi
          .query('plugin::users-permissions.permission')
          .findOne({
            where: {
              action: perm.action,
              role: publicRole.id,
            },
          });

        if (existing) {
          await strapi.query('plugin::users-permissions.permission').update({
            where: { id: existing.id },
            data: { enabled: true },
          });
        } else {
          await strapi.query('plugin::users-permissions.permission').create({
            data: {
              action: perm.action,
              role: publicRole.id,
              enabled: true,
            },
          });
        }
      }
    }

    // Seed default shipping option if none exists
    const shippingOptions = await strapi
      .documents('api::shipping-option.shipping-option')
      .findMany({ limit: 1 });

    if (shippingOptions.length === 0) {
      await strapi.documents('api::shipping-option.shipping-option').create({
        data: {
          name: 'FedEx Express',
          deliveryTime: 'Shipped in 7-8 days',
          price: 12.0,
        },
        status: 'published',
      });
    }

    // Seed default promo code if none exists
    const promoCodes = await strapi
      .documents('api::promo-code.promo-code')
      .findMany({ limit: 1 });

    if (promoCodes.length === 0) {
      await strapi.documents('api::promo-code.promo-code').create({
        data: {
          code: '#4RT345',
          discountType: 'percentage',
          discountValue: 10,
          isActive: true,
        },
        status: 'published',
      });
    }
  },
};
