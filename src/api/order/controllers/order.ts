/**
 * Order controller – handles user-scoped order creation and listing
 */

import { factories } from '@strapi/strapi';
import { sendAdminOrderEmail } from '../utils/send-admin-order-email';

/** Generate a unique order ID like ORD-2026-001 */
const generateOrderId = async (strapi: any) => {
  const year = new Date().getFullYear();
  const existingOrders = await strapi.documents('api::order.order').findMany({
    filters: {
      orderId: { $startsWith: `ORD-${year}-` },
    },
    sort: ['orderId:desc'],
    limit: 1,
  });

  let nextNumber = 1;
  if (existingOrders.length > 0) {
    const lastId = existingOrders[0].orderId as string;
    const parts = lastId.split('-');
    const lastNum = parseInt(parts[2] ?? '0', 10);
    nextNumber = lastNum + 1;
  }

  return `ORD-${year}-${String(nextNumber).padStart(3, '0')}`;
};

/** Resolve a relation documentId from numeric id or string */
const resolveDocumentId = async (
  strapi: any,
  uid: string,
  ref: string | number
): Promise<string | null> => {
  if (typeof ref === 'string') return ref;
  const entry = await strapi.documents(uid).findFirst({
    filters: { id: { $eq: ref } },
  });
  if (entry?.documentId) return entry.documentId;

  const row = await strapi.db.query(uid).findOne({ where: { id: ref } });
  return row?.documentId ?? null;
};

/** Fetch orders for a user via Document Service (avoids REST user filter validation) */
const resolveOrderStatusFilter = (query: Record<string, unknown>) => {
  if (typeof query.orderStatus === 'string') return query.orderStatus;
  if (typeof query.status === 'string') return query.status;
  return undefined;
};

const fetchUserOrders = async (
  strapi: any,
  userId: number,
  orderStatus?: string
) => {
  const filters: Record<string, any> = {
    user: { id: { $eq: userId } },
  };

  if (orderStatus) {
    filters.orderStatus = { $eq: orderStatus };
  }

  return strapi.documents('api::order.order').findMany({
    filters,
    populate: {
      items: {
        populate: {
          medicine: { populate: ['image'] },
        },
      },
      shippingOption: true,
    },
    sort: ['orderDate:desc'],
  });
};

const buildListMeta = (total: number) => ({
  pagination: {
    page: 1,
    pageSize: total,
    pageCount: 1,
    total,
  },
});

const validStatuses = ['Processing', 'Shipped', 'Delivered', 'Cancelled'] as const;

export default factories.createCoreController('api::order.order', ({ strapi }) => ({
  /**
   * Custom route: GET /api/orders/my – fetch logged-in user's orders
   */
  async findMyOrders(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to view your orders');
    }

    const orderStatus = resolveOrderStatusFilter(
      ctx.query as Record<string, unknown>
    );

    const orders = await fetchUserOrders(strapi, user.id, orderStatus);

    return {
      data: orders,
      meta: buildListMeta(orders.length),
    };
  },

  /**
   * Core GET /api/orders – delegates to Document Service (same as findMyOrders)
   */
  async find(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to view your orders');
    }

    const queryFilters =
      typeof ctx.query.filters === 'object' && ctx.query.filters !== null
        ? (ctx.query.filters as Record<string, any>)
        : {};

    const orderStatus =
      (queryFilters.orderStatus?.$eq as string | undefined) ??
      (queryFilters.status?.$eq as string | undefined);
    const orders = await fetchUserOrders(strapi, user.id, orderStatus);

    return {
      data: orders,
      meta: buildListMeta(orders.length),
    };
  },

  /**
   * Create a new order for the authenticated user
   */
  async create(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to place an order');
    }

    const bodyData = ctx.request.body?.data ?? {};
    const orderId = await generateOrderId(strapi);
    const userDocumentId = user.documentId ?? user.id;

    const orderItems = [];
    if (Array.isArray(bodyData.items)) {
      for (const item of bodyData.items) {
        const medicineDocumentId = await resolveDocumentId(
          strapi,
          'api::medicine.medicine',
          item.medicine
        );
        orderItems.push({
          quantity: item.quantity,
          price: item.price,
          ...(medicineDocumentId ? { medicine: medicineDocumentId } : {}),
        });
      }
    }

    let shippingOptionDocumentId: string | null = null;
    if (bodyData.shippingOption) {
      shippingOptionDocumentId = await resolveDocumentId(
        strapi,
        'api::shipping-option.shipping-option',
        bodyData.shippingOption
      );
    }

    const created = await strapi.documents('api::order.order').create({
      data: {
        orderId,
        orderDate: bodyData.orderDate ?? new Date().toISOString(),
        orderStatus:
          bodyData.orderStatus ?? bodyData.status ?? 'Processing',
        subtotal: bodyData.subtotal,
        shippingFee: bodyData.shippingFee ?? 0,
        discount: bodyData.discount ?? 0,
        totalAmount: bodyData.totalAmount,
        paymentMethod: bodyData.paymentMethod,
        deliveryAddressLabel: bodyData.deliveryAddressLabel,
        deliveryAddress: bodyData.deliveryAddress,
        promoCode: bodyData.promoCode,
        items: orderItems,
        user: userDocumentId,
        ...(shippingOptionDocumentId
          ? { shippingOption: shippingOptionDocumentId }
          : {}),
      },
      populate: {
        items: {
          populate: {
            medicine: { populate: ['image'] },
          },
        },
        shippingOption: true,
      },
    });

    const cartItems = await strapi.documents('api::cart.cart').findMany({
      filters: { user: { id: { $eq: user.id } } },
    });

    for (const item of cartItems) {
      await strapi.documents('api::cart.cart').delete({
        documentId: item.documentId,
      });
    }

    // Notify admin by email (non-blocking – order still succeeds if email fails)
    sendAdminOrderEmail(strapi, created, {
      email: user.email,
      username: user.username,
    }).catch((error) => {
      strapi.log.error('[order-email] Failed to send admin notification:', error);
    });

    return { data: created };
  },

  /**
   * Update order fields via Document Service (for admin REST / API clients)
   */
  async update(ctx) {
    const { documentId } = ctx.params;
    const bodyData = ctx.request.body?.data ?? {};

    const allowedFields = [
      'orderStatus',
      'subtotal',
      'shippingFee',
      'discount',
      'totalAmount',
      'paymentMethod',
      'deliveryAddressLabel',
      'deliveryAddress',
      'promoCode',
    ];

    const updateData: Record<string, any> = {};
    for (const key of allowedFields) {
      if (bodyData[key] !== undefined) {
        updateData[key] = bodyData[key];
      }
    }

    if (bodyData.status !== undefined && bodyData.orderStatus === undefined) {
      updateData.orderStatus = bodyData.status;
    }

    if (
      updateData.orderStatus &&
      !validStatuses.includes(updateData.orderStatus)
    ) {
      return ctx.badRequest(
        `Invalid orderStatus. Use: ${validStatuses.join(', ')}`
      );
    }

    const updated = await strapi.documents('api::order.order').update({
      documentId,
      data: updateData,
      populate: {
        items: {
          populate: {
            medicine: { populate: ['image'] },
          },
        },
        shippingOption: true,
      },
    });

    return { data: updated };
  },

  /**
   * Custom route: PATCH /api/orders/:documentId/status
   * Admin API token only (disabled for app users in Users & Permissions).
   * Body: { "orderStatus": "Shipped" } or { "status": "Shipped" }
   */
  async updateStatus(ctx) {
    const { documentId } = ctx.params;
    const body = ctx.request.body ?? {};
    const orderStatus = body.orderStatus ?? body.status;

    if (
      !orderStatus ||
      !validStatuses.includes(orderStatus as (typeof validStatuses)[number])
    ) {
      return ctx.badRequest(
        `orderStatus must be one of: ${validStatuses.join(', ')}`
      );
    }

    const updated = await strapi
      .service('api::order.order')
      .updateStatus(documentId, orderStatus);

    return { data: updated };
  },

  /**
   * Fetch a single order detail
   */
  async findOne(ctx) {
    const user = ctx.state.user;
    if (!user) {
      return ctx.unauthorized('You must be logged in to view order details');
    }

    const { documentId } = ctx.params;

    const order = await strapi.documents('api::order.order').findOne({
      documentId,
      populate: {
        items: {
          populate: {
            medicine: { populate: ['image', 'category'] },
          },
        },
        shippingOption: true,
      },
    });

    return { data: order };
  },
}));
