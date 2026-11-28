import type { ProductCategory, ProductUnit } from '@workspace/api-client-react';

export const categories: { value: ProductCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'Everything' },
  { value: 'produce', label: 'Fresh produce' },
  { value: 'foodstuff', label: 'Foodstuff' },
  { value: 'feeds', label: 'Animal feeds' },
  { value: 'seeds', label: 'Seeds' },
  { value: 'fertilizers', label: 'Fertilizers' },
  { value: 'equipment', label: 'Equipment' },
];

export const units: ProductUnit[] = ['kg', 'bag', 'crate', 'litre', 'tonne', 'piece'];

export const money = (value: number) => `₦${Number(value || 0).toLocaleString('en-NG')}`;

export const pretty = (value: string) =>
  value.replaceAll('_', ' ').replace(/\b\w/g, (m) => m.toUpperCase());

export const nextSellerOrderTransition: Record<
  string,
  { value: 'processing' | 'in_transit' | 'delivered'; label: string } | undefined
> = {
  paid: { value: 'processing', label: 'Mark processing' },
  processing: { value: 'in_transit', label: 'Mark in transit' },
  in_transit: { value: 'delivered', label: 'Mark delivered' },
};
