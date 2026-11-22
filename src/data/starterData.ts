import type { CarOffer, CatalogCar, FuelType, PlatformBank, TransmissionType } from '../types/karya';
import heroMoroccoDrive from '../assets/images/hero_morocco_drive_1794682738472.jpg';
import carDaciaDuster from '../assets/images/car_dacia_duster_1794682738207.jpg';
import carRenaultClio from '../assets/images/car_renault_clio_1794682738372.jpg';
import carPeugeot208 from '../assets/images/car_peugeot_208_1794682740248.jpg';
import carHyundaiTucson from '../assets/images/car_hyundai_tucson_1794765025832.jpg';
import carVwGolf from '../assets/images/car_vw_golf_1794765027161.jpg';

export const HERO_IMAGE_URL = heroMoroccoDrive;
export const DEFAULT_CAR_IMAGE_URL = carRenaultClio;

export const MAX_CATALOG_CARS = 50;

export const KNOWN_ECONOMIC_BRANDS: string[] = [
  'Dacia',
  'Renault',
  'Peugeot',
  'Citroën',
  'Ford',
  'Hyundai',
  'Fiat',
  'Volkswagen',
  'Kia',
  'Opel',
  'Toyota',
];

export const STARTER_IMAGE_TEMPLATES = [
  { label: 'Dacia Duster', url: carDaciaDuster },
  { label: 'Renault Clio 5', url: carRenaultClio },
  { label: 'Peugeot 208', url: carPeugeot208 },
  { label: 'Hyundai / SUV', url: carHyundaiTucson },
  { label: 'VW Golf 8', url: carVwGolf },
];

const BUNDLED_CAR_ASSETS = new Set<string>([
  carDaciaDuster,
  carRenaultClio,
  carPeugeot208,
  carHyundaiTucson,
  carVwGolf,
]);

export function getModelFallbackImage(brand: string, model: string): string {
  const key = `${brand} ${model}`.toLowerCase();
  if (key.includes('duster')) return carDaciaDuster;
  if (key.includes('sandero') || key.includes('logan') || key.includes('dacia')) return carDaciaDuster;
  if (key.includes('clio') || key.includes('megane') || key.includes('renault')) return carRenaultClio;
  if (key.includes('208') || key.includes('301') || key.includes('peugeot') || key.includes('c3') || key.includes('citro')) return carPeugeot208;
  if (key.includes('tucson') || key.includes('hyundai')) return carHyundaiTucson;
  if (key.includes('golf') || key.includes('polo') || key.includes('volkswagen') || key.includes('vw') || key.includes('ford') || key.includes('fiesta') || key.includes('focus')) return carVwGolf;
  return DEFAULT_CAR_IMAGE_URL;
}

/**
 * يربط كل موديل في قاعدة البيانات بصورة مرجعية عالية الجودة عند غياب رابط صالح
 */
export function resolveCatalogImage(brand: string, model: string, explicitUrl?: string | null): string {
  const clean = explicitUrl?.trim();
  const fallback = getModelFallbackImage(brand, model);

  if (!clean) return fallback;

  if (BUNDLED_CAR_ASSETS.has(clean)) {
    return clean;
  }

  // Ignore stale dev/build Vite paths persisted in DB from previous builds
  if (clean.startsWith('/src/assets/') || clean.startsWith('/assets/')) {
    return fallback;
  }

  if (
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('data:image/') ||
    clean.startsWith('blob:')
  ) {
    return clean;
  }

  return fallback;
}

export const STARTER_CATALOG: CatalogCar[] = [
  {
    id: 'cat-dacia-sandero',
    brand: 'Dacia',
    model: 'Sandero Stepway',
    category: 'Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carDaciaDuster,
  },
  {
    id: 'cat-dacia-logan',
    brand: 'Dacia',
    model: 'Logan',
    category: 'Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carRenaultClio,
  },
  {
    id: 'cat-dacia-duster',
    brand: 'Dacia',
    model: 'Duster',
    category: 'SUV Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carDaciaDuster,
  },
  {
    id: 'cat-renault-clio5',
    brand: 'Renault',
    model: 'Clio 5',
    category: 'Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carRenaultClio,
  },
  {
    id: 'cat-renault-megane',
    brand: 'Renault',
    model: 'Megane 4',
    category: 'Berline Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'automatic',
    image_url: carVwGolf,
  },
  {
    id: 'cat-peugeot-208',
    brand: 'Peugeot',
    model: '208',
    category: 'Économique',
    seats: 5,
    default_fuel: 'essence',
    default_transmission: 'manual',
    image_url: carPeugeot208,
  },
  {
    id: 'cat-peugeot-301',
    brand: 'Peugeot',
    model: '301',
    category: 'Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carRenaultClio,
  },
  {
    id: 'cat-ford-fiesta',
    brand: 'Ford',
    model: 'Fiesta',
    category: 'Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carPeugeot208,
  },
  {
    id: 'cat-ford-focus',
    brand: 'Ford',
    model: 'Focus',
    category: 'Berline Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carVwGolf,
  },
  {
    id: 'cat-hyundai-i10',
    brand: 'Hyundai',
    model: 'i10',
    category: 'Citadine',
    seats: 5,
    default_fuel: 'essence',
    default_transmission: 'manual',
    image_url: carPeugeot208,
  },
  {
    id: 'cat-hyundai-i20',
    brand: 'Hyundai',
    model: 'i20',
    category: 'Économique',
    seats: 5,
    default_fuel: 'essence',
    default_transmission: 'automatic',
    image_url: carRenaultClio,
  },
  {
    id: 'cat-citroen-c3',
    brand: 'Citroën',
    model: 'C3',
    category: 'Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carPeugeot208,
  },
  {
    id: 'cat-fiat-500',
    brand: 'Fiat',
    model: '500',
    category: 'Citadine',
    seats: 4,
    default_fuel: 'essence',
    default_transmission: 'manual',
    image_url: carPeugeot208,
  },
  {
    id: 'cat-vw-polo',
    brand: 'Volkswagen',
    model: 'Polo',
    category: 'Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'manual',
    image_url: carVwGolf,
  },
  {
    id: 'cat-vw-golf8',
    brand: 'Volkswagen',
    model: 'Golf 8',
    category: 'Berline Économique',
    seats: 5,
    default_fuel: 'diesel',
    default_transmission: 'automatic',
    image_url: carVwGolf,
  },
];

export function mapCatalogRow(row: Record<string, any>): CatalogCar {
  const brand = String(row.brand || '');
  const model = String(row.model || '');
  return {
    id: String(row.id),
    brand,
    model,
    category: String(row.category || 'Économique'),
    seats: Number(row.seats ?? 5),
    default_fuel: (row.default_fuel as FuelType) || 'diesel',
    default_transmission: (row.default_transmission as TransmissionType) || 'manual',
    image_url: resolveCatalogImage(brand, model, row.image_url),
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

export const STARTER_BANKS: PlatformBank[] = [
  {
    id: 'bank-al-barid',
    code: 'AL_BARID',
    short_name: 'AL BARID',
    display_name_ar: 'البريد بنك',
    account_holder_name: 'Karya Platform SARL',
    rib: '350 810 0000000000001234 45',
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'bank-chaabi',
    code: 'CHAABI',
    short_name: 'CHAABI',
    display_name_ar: 'البنك الشعبي',
    account_holder_name: 'Karya Platform SARL',
    rib: '101 780 2111100000005678 12',
    sort_order: 2,
    is_active: true,
  },
  {
    id: 'bank-cih',
    code: 'CIH',
    short_name: 'CIH',
    display_name_ar: 'CIH Bank',
    account_holder_name: 'Karya Platform SARL',
    rib: '230 780 0000000000009012 34',
    sort_order: 3,
    is_active: true,
  },
  {
    id: 'bank-tijjari',
    code: 'TIJJARI',
    short_name: 'TIJJARI',
    display_name_ar: 'التجاري وفا بنك',
    account_holder_name: 'Karya Platform SARL',
    rib: '007 780 0000000000003456 78',
    sort_order: 4,
    is_active: true,
  },
  {
    id: 'bank-bmce',
    code: 'BMCE',
    short_name: 'BMCE',
    display_name_ar: 'Bank of Africa',
    account_holder_name: 'Karya Platform SARL',
    rib: '011 780 0000000000007890 91',
    sort_order: 5,
    is_active: true,
  },
  {
    id: 'bank-cashplus',
    code: 'CASHPLUS',
    short_name: 'CASHPLUS',
    display_name_ar: 'كاش بلوس',
    account_holder_name: 'Karya Platform SARL',
    rib: '840 780 0000000000004321 65',
    sort_order: 6,
    is_active: true,
  },
];

export const STARTER_CARS: CarOffer[] = [
  {
    id: 'demo-car-1',
    agency_id: 'demo-agency-1',
    agency_name: 'أطلس كار الدار البيضاء',
    agency_trusted_badge: true,
    agency_trust_score: 94,
    agency_rating: 4.9,
    agency_rating_count: 42,
    brand: 'Dacia',
    model: 'Duster',
    model_year: 2025,
    fuel_type: 'diesel',
    transmission: 'manual',
    seats: 5,
    primary_image_url: carDaciaDuster,
    gallery_images: [carDaciaDuster],
    daily_price: 300,
    deposit_amount: 0,
    city: 'Casablanca',
    status: 'available',
    distance_km: 2.4,
    is_demo: true,
  },
  {
    id: 'demo-car-2',
    agency_id: 'demo-agency-2',
    agency_name: 'ماروك درايف الدار البيضاء',
    agency_trusted_badge: true,
    agency_trust_score: 89,
    agency_rating: 4.8,
    agency_rating_count: 31,
    brand: 'Renault',
    model: 'Clio 5',
    model_year: 2025,
    fuel_type: 'diesel',
    transmission: 'automatic',
    seats: 5,
    primary_image_url: carRenaultClio,
    gallery_images: [carRenaultClio],
    daily_price: 250,
    deposit_amount: 1000,
    city: 'Casablanca',
    status: 'available',
    distance_km: 4.1,
    is_demo: true,
  },
  {
    id: 'demo-car-3',
    agency_id: 'demo-agency-1',
    agency_name: 'أطلس كار الدار البيضاء',
    agency_trusted_badge: true,
    agency_trust_score: 94,
    agency_rating: 4.9,
    agency_rating_count: 42,
    brand: 'Peugeot',
    model: '208',
    model_year: 2025,
    fuel_type: 'essence',
    transmission: 'manual',
    seats: 5,
    primary_image_url: carPeugeot208,
    gallery_images: [carPeugeot208],
    daily_price: 200,
    deposit_amount: 0,
    city: 'Casablanca',
    status: 'available',
    distance_km: 3.3,
    is_demo: true,
  },
  {
    id: 'demo-car-3b',
    agency_id: 'demo-agency-2',
    agency_name: 'vite car الدار البيضاء',
    agency_trust_score: 84,
    agency_rating: 5.0,
    agency_rating_count: 19,
    brand: 'Citroën',
    model: 'C3',
    model_year: 2025,
    fuel_type: 'diesel',
    transmission: 'manual',
    seats: 5,
    primary_image_url: carPeugeot208,
    gallery_images: [carPeugeot208],
    daily_price: 280,
    deposit_amount: 2000,
    city: 'Casablanca',
    status: 'available',
    distance_km: 2.9,
    is_booked: true,
    booked_until: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
    is_demo: true,
  },
  {
    id: 'demo-car-4',
    agency_id: 'demo-agency-3',
    agency_name: 'نخيل موبيليتي مراكش',
    agency_trusted_badge: true,
    agency_trust_score: 96,
    agency_rating: 4.9,
    agency_rating_count: 58,
    brand: 'Dacia',
    model: 'Duster',
    model_year: 2025,
    fuel_type: 'diesel',
    transmission: 'automatic',
    seats: 5,
    primary_image_url: carDaciaDuster,
    gallery_images: [carDaciaDuster],
    daily_price: 300,
    deposit_amount: 1000,
    city: 'Marrakech',
    status: 'available',
    distance_km: 1.9,
    is_demo: true,
  },
  {
    id: 'demo-car-5',
    agency_id: 'demo-agency-3',
    agency_name: 'نخيل موبيليتي مراكش',
    agency_trusted_badge: true,
    agency_trust_score: 96,
    agency_rating: 4.9,
    agency_rating_count: 58,
    brand: 'Renault',
    model: 'Clio 5',
    model_year: 2025,
    fuel_type: 'diesel',
    transmission: 'manual',
    seats: 5,
    primary_image_url: carRenaultClio,
    gallery_images: [carRenaultClio],
    daily_price: 200,
    deposit_amount: 0,
    city: 'Marrakech',
    status: 'available',
    distance_km: 3.1,
    is_demo: true,
  },
  {
    id: 'demo-car-6',
    agency_id: 'demo-agency-4',
    agency_name: 'سوس كار أكادير',
    agency_trust_score: 82,
    agency_rating: 4.7,
    agency_rating_count: 19,
    brand: 'Peugeot',
    model: '208',
    model_year: 2024,
    fuel_type: 'essence',
    transmission: 'automatic',
    seats: 5,
    primary_image_url: carPeugeot208,
    gallery_images: [carPeugeot208],
    daily_price: 250,
    deposit_amount: 0,
    city: 'Agadir',
    status: 'available',
    distance_km: 3.2,
    is_demo: true,
  },
  {
    id: 'demo-car-7',
    agency_id: 'demo-agency-5',
    agency_name: 'كابيتال رينت الرباط',
    agency_trusted_badge: true,
    agency_trust_score: 90,
    agency_rating: 4.8,
    agency_rating_count: 27,
    brand: 'Volkswagen',
    model: 'Golf 8',
    model_year: 2025,
    fuel_type: 'diesel',
    transmission: 'automatic',
    seats: 5,
    primary_image_url: carVwGolf,
    gallery_images: [carVwGolf],
    daily_price: 390,
    deposit_amount: 3000,
    city: 'Rabat',
    status: 'available',
    distance_km: 2.8,
    is_demo: true,
  },
  {
    id: 'demo-car-8',
    agency_id: 'demo-agency-6',
    agency_name: 'البوغاز كار طنجة',
    agency_trust_score: 86,
    agency_rating: 4.8,
    agency_rating_count: 34,
    brand: 'Volkswagen',
    model: 'Polo',
    model_year: 2025,
    fuel_type: 'diesel',
    transmission: 'manual',
    seats: 5,
    primary_image_url: carVwGolf,
    gallery_images: [carVwGolf],
    daily_price: 250,
    deposit_amount: 1000,
    city: 'Tangier',
    status: 'available',
    distance_km: 2.1,
    is_demo: true,
  },
  {
    id: 'demo-car-9',
    agency_id: 'demo-agency-7',
    agency_name: 'فاس درايف',
    agency_trust_score: 88,
    agency_rating: 4.8,
    agency_rating_count: 22,
    brand: 'Hyundai',
    model: 'i20',
    model_year: 2025,
    fuel_type: 'essence',
    transmission: 'automatic',
    seats: 5,
    primary_image_url: carHyundaiTucson,
    gallery_images: [carHyundaiTucson],
    daily_price: 240,
    deposit_amount: 0,
    city: 'Fès',
    status: 'available',
    distance_km: 1.8,
    is_demo: true,
  },
];
