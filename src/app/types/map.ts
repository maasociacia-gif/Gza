export type ServiceCategoryKey =
  | 'all'
  | 'here_i_am'
  | 'auto_mechanic'
  | 'cargo_moving'
  | 'parcels'
  | 'lawyer'
  | 'doctor'
  | 'translator'
  | 'teacher'
  | 'beauty_salon'
  | 'home_handyman'
  | 'taxi_transfer'
  | 'travel_agency'
  | 'accounting_finance'
  | 'food_products'
  | 'babysitter_care'
  | 'real_estate'
  | 'other';

export interface CategoryOption {
  key: ServiceCategoryKey;
  labelGe: string;
  pinColor: string;
}

export const MAP_CATEGORIES: CategoryOption[] = [
  { key: 'all', labelGe: 'ყველა სერვისი', pinColor: '#DC143C' },
  { key: 'here_i_am', labelGe: 'აქ ვარ მე', pinColor: '#38BDF8' },
  { key: 'auto_mechanic', labelGe: 'ავტოსერვისი / ხელოსნები', pinColor: '#F59E0B' },
  { key: 'cargo_moving', labelGe: 'ტვირთის გადაზიდვა', pinColor: '#FB923C' },
  { key: 'parcels', labelGe: 'ამანათები', pinColor: '#A855F7' },
  { key: 'lawyer', labelGe: 'იურისტი / ადვოკატი', pinColor: '#EF4444' },
  { key: 'doctor', labelGe: 'ოჯახის ექიმი / სამედიცინო', pinColor: '#10B981' },
  { key: 'translator', labelGe: 'თარჯიმანი', pinColor: '#6366F1' },
  { key: 'teacher', labelGe: 'მასწავლებელი', pinColor: '#14B8A6' },
  { key: 'beauty_salon', labelGe: 'სილამაზის სალონი', pinColor: '#EC4899' },
  { key: 'home_handyman', labelGe: 'სახლის ხელოსნები', pinColor: '#EAB308' },
  { key: 'taxi_transfer', labelGe: 'ტაქსი / ტრანსფერი', pinColor: '#06B6D4' },
  { key: 'travel_agency', labelGe: 'ტურისტული სააგენტო', pinColor: '#8B5CF6' },
  { key: 'accounting_finance', labelGe: 'ბუღალტერი / ფინანსები', pinColor: '#22C55E' },
  { key: 'food_products', labelGe: 'ქართული პროდუქტები / კვება', pinColor: '#F97316' },
  { key: 'babysitter_care', labelGe: 'ძიძა / მომვლელი', pinColor: '#F43F5E' },
  { key: 'real_estate', labelGe: 'უძრავი ქონება / ბინა', pinColor: '#3B82F6' },
  { key: 'other', labelGe: 'სხვა', pinColor: '#94A3B8' },
];

export interface MapPinItem {
  id: string;
  kind: 'here_i_am' | 'service';
  title: string;
  category: Exclude<ServiceCategoryKey, 'all'>;
  description?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  plz: string;
  city: string;
  address?: string | null;
  lat: number;
  lng: number;
  isVerified?: boolean;
}
