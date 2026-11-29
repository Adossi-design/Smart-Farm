// Shared vocabularies. The client keeps a matching copy in client/src/lib/constants.js.

export const ROLES = ['buyer', 'seller', 'admin'];
export const SELF_SERVICE_ROLES = ['buyer', 'seller'];
export const USER_STATUSES = ['active', 'suspended'];

export const CATEGORY_LABELS = {
  vegetables: 'Vegetables',
  fruits: 'Fruits',
  grains: 'Grains & cereals',
  legumes: 'Legumes & nuts',
  tubers: 'Roots & tubers',
  livestock: 'Livestock',
  meat: 'Meat',
  fish: 'Fish',
  'dairy-eggs': 'Dairy & eggs',
  'spices-herbs': 'Spices & herbs',
  processed: 'Flour, oil & honey',
  seeds: 'Seeds & seedlings',
  other: 'Other'
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS);

export const UNITS = ['kg', 'g', 'ton', 'litre', 'piece', 'bunch', 'dozen', 'bag', 'crate'];

// active: visible in the market. archived: hidden by the seller. removed: taken down by an admin.
export const PRODUCT_STATUSES = ['active', 'archived', 'removed'];

export const ORDER_STATUSES = ['pending', 'confirmed', 'ready', 'delivered', 'cancelled'];

// Allowed order status changes, by who is making them.
export const ORDER_TRANSITIONS = {
  seller: {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['ready', 'cancelled'],
    ready: ['delivered']
  },
  buyer: {
    pending: ['cancelled']
  }
};

export const PAYMENT_METHODS = ['cash_on_delivery'];

export const REPORT_TARGETS = ['user', 'product'];
export const REPORT_REASONS = ['scam', 'fake_product', 'inappropriate', 'harassment', 'other'];
export const REPORT_STATUSES = ['open', 'resolved', 'dismissed'];
