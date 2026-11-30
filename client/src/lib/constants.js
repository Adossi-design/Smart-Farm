import {
  Apple,
  Bean,
  Beef,
  Carrot,
  Egg,
  Fish,
  Leaf,
  Package,
  PawPrint,
  Salad,
  ShoppingBasket,
  Sprout,
  Wheat
} from 'lucide-react';
import dairyImage from '../assets/categories/dairy-eggs.webp';
import fishImage from '../assets/categories/fish.webp';
import fruitsImage from '../assets/categories/fruits.webp';
import grainsImage from '../assets/categories/grains.webp';
import legumesImage from '../assets/categories/legumes.webp';
import livestockImage from '../assets/categories/livestock.webp';
import meatImage from '../assets/categories/meat.webp';
import otherImage from '../assets/categories/other.webp';
import processedImage from '../assets/categories/processed.webp';
import seedsImage from '../assets/categories/seeds.webp';
import spicesImage from '../assets/categories/spices-herbs.webp';
import tubersImage from '../assets/categories/tubers.webp';
import vegetablesImage from '../assets/categories/vegetables.webp';

// Keep in sync with server/src/constants.js.

export const CATEGORIES = [
  { value: 'vegetables', label: 'Vegetables', icon: Salad, image: vegetablesImage, tint: 'bg-leaf-100 text-leaf-700' },
  { value: 'fruits', label: 'Fruits', icon: Apple, image: fruitsImage, tint: 'bg-sun-100 text-sun-700' },
  { value: 'grains', label: 'Grains & cereals', icon: Wheat, image: grainsImage, tint: 'bg-sun-50 text-sun-700' },
  { value: 'legumes', label: 'Legumes & nuts', icon: Bean, image: legumesImage, tint: 'bg-sun-100 text-sun-700' },
  { value: 'tubers', label: 'Roots & tubers', icon: Carrot, image: tubersImage, tint: 'bg-clay-100 text-clay-700' },
  { value: 'livestock', label: 'Livestock', icon: PawPrint, image: livestockImage, tint: 'bg-sage-200 text-sage-800' },
  { value: 'meat', label: 'Meat', icon: Beef, image: meatImage, tint: 'bg-clay-100 text-clay-700' },
  { value: 'fish', label: 'Fish', icon: Fish, image: fishImage, tint: 'bg-sky-100 text-sky-700' },
  { value: 'dairy-eggs', label: 'Dairy & eggs', icon: Egg, image: dairyImage, tint: 'bg-sun-50 text-sun-700' },
  { value: 'spices-herbs', label: 'Spices & herbs', icon: Leaf, image: spicesImage, tint: 'bg-leaf-100 text-leaf-700' },
  { value: 'processed', label: 'Flour, oil & honey', icon: Package, image: processedImage, tint: 'bg-sun-100 text-sun-700' },
  { value: 'seeds', label: 'Seeds & seedlings', icon: Sprout, image: seedsImage, tint: 'bg-lime-100 text-lime-700' },
  { value: 'other', label: 'Other', icon: ShoppingBasket, image: otherImage, tint: 'bg-sage-100 text-sage-700' }
];

export const categoryMeta = (value) => CATEGORIES.find((c) => c.value === value) || CATEGORIES.at(-1);

export const UNITS = [
  { value: 'kg', label: 'kg' },
  { value: 'g', label: 'g' },
  { value: 'ton', label: 'ton' },
  { value: 'litre', label: 'litre' },
  { value: 'piece', label: 'piece' },
  { value: 'bunch', label: 'bunch' },
  { value: 'dozen', label: 'dozen' },
  { value: 'bag', label: 'bag' },
  { value: 'crate', label: 'crate' }
];

export const ORDER_STATUS = {
  pending: { label: 'Awaiting seller', tone: 'amber', description: 'Your order is awaiting the seller’s acceptance.' },
  confirmed: { label: 'Confirmed', tone: 'sky', description: 'The seller has accepted the order and is preparing it.' },
  ready: { label: 'Ready', tone: 'violet', description: 'The order is packed and ready for delivery or collection.' },
  delivered: { label: 'Delivered', tone: 'green', description: 'The order has been delivered and paid for.' },
  cancelled: { label: 'Cancelled', tone: 'stone', description: 'This order was cancelled and the items were returned to stock.' }
};

export const ORDER_STEPS = ['pending', 'confirmed', 'ready', 'delivered'];

// When each step happened, from the order's timestamps.
export const ORDER_STEP_TIME = { pending: 'createdAt', confirmed: 'confirmedAt', ready: 'readyAt', delivered: 'deliveredAt' };

export const PRODUCT_STATUS = {
  active: { label: 'Live', tone: 'green' },
  archived: { label: 'Hidden', tone: 'stone' },
  removed: { label: 'Removed by admin', tone: 'red' }
};

export const REPORT_REASONS = [
  { value: 'scam', label: 'Scam or fraud' },
  { value: 'fake_product', label: 'Misleading or fake listing' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'harassment', label: 'Harassment or abuse' },
  { value: 'other', label: 'Something else' }
];

export const REPORT_STATUS = {
  open: { label: 'Open', tone: 'amber' },
  resolved: { label: 'Resolved', tone: 'green' },
  dismissed: { label: 'Dismissed', tone: 'stone' }
};

export const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'top_rated', label: 'Top-rated sellers' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' }
];

// Quick replies offered to buyers in a new or product conversation.
export const QUICK_REPLIES = [
  'Is this still available?',
  'Can you deliver to my area?',
  'What price can you offer for a larger order?',
  'When was this harvested?'
];

export const FOOTER_COLUMNS = [
  {
    title: 'Marketplace',
    links: [
      ['Browse everything', '/?view=all'],
      ['Vegetables', '/?category=vegetables'],
      ['Fruits', '/?category=fruits'],
      ['Fish', '/?category=fish'],
      ['Grains & cereals', '/?category=grains']
    ]
  },
  {
    title: 'Sell',
    links: [
      ['Start selling', '/register?role=seller'],
      ['Seller dashboard', '/seller'],
      ['How it works', '/about']
    ]
  },
  {
    title: 'Your account',
    links: [
      ['Orders', '/orders'],
      ['Messages', '/messages'],
      ['Settings', '/account']
    ]
  }
];
