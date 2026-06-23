/**
 * Strapi admin panel customization
 */

import type { StrapiApp } from '@strapi/strapi/admin';

export default {
  config: {
    locales: [],
  },
  bootstrap(app: StrapiApp) {
    // Admin panel ready – orders can be managed under Content Manager → Order
    console.log('Medixo admin: manage order status under Content Manager → Order');
  },
};
