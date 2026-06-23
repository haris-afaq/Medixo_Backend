import type { Schema, Struct } from '@strapi/strapi';

export interface MedicineComponentIngradients extends Struct.ComponentSchema {
  collectionName: 'components_medicine_component_ingradients';
  info: {
    displayName: 'Ingradients';
  };
  attributes: {
    description: Schema.Attribute.Text;
    heading: Schema.Attribute.String;
    weight: Schema.Attribute.BigInteger;
  };
}

export interface MedicineComponentUsage extends Struct.ComponentSchema {
  collectionName: 'components_medicine_component_usages';
  info: {
    displayName: 'Usage';
  };
  attributes: {
    description: Schema.Attribute.Text;
    heading: Schema.Attribute.String;
  };
}

export interface OrderComponentOrderItem extends Struct.ComponentSchema {
  collectionName: 'components_order_component_order_items';
  info: {
    description: 'Individual medicine item within an order';
    displayName: 'Order Item';
  };
  attributes: {
    medicine: Schema.Attribute.Relation<'oneToOne', 'api::medicine.medicine'>;
    price: Schema.Attribute.Decimal & Schema.Attribute.Required;
    quantity: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<1>;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'medicine-component.ingradients': MedicineComponentIngradients;
      'medicine-component.usage': MedicineComponentUsage;
      'order-component.order-item': OrderComponentOrderItem;
    }
  }
}
