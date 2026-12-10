import React from 'react';
import {
  Layers,
  UserCheck,
  Wrench,
  Truck,
  Package,
  Scale,
  Stethoscope,
  Languages,
  GraduationCap,
  Sparkles,
  Hammer,
  Car,
  Plane,
  Calculator,
  Utensils,
  HeartHandshake,
  Home,
  MoreHorizontal,
} from 'lucide-react';
import { ServiceCategoryKey } from '../types/map';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export function getCategoryIcon(key: ServiceCategoryKey) {
  const props = { className: 'w-4 h-4 shrink-0 text-white' };
  switch (key) {
    case 'all':
      return <Layers {...props} />;
    case 'here_i_am':
      return <UserCheck {...props} />;
    case 'auto_mechanic':
      return <Wrench {...props} />;
    case 'cargo_moving':
      return <Truck {...props} />;
    case 'parcels':
      return <Package {...props} />;
    case 'lawyer':
      return <Scale {...props} />;
    case 'doctor':
      return <Stethoscope {...props} />;
    case 'translator':
      return <Languages {...props} />;
    case 'teacher':
      return <GraduationCap {...props} />;
    case 'beauty_salon':
      return <Sparkles {...props} />;
    case 'home_handyman':
      return <Hammer {...props} />;
    case 'taxi_transfer':
      return <Car {...props} />;
    case 'travel_agency':
      return <Plane {...props} />;
    case 'accounting_finance':
      return <Calculator {...props} />;
    case 'food_products':
      return <Utensils {...props} />;
    case 'babysitter_care':
      return <HeartHandshake {...props} />;
    case 'real_estate':
      return <Home {...props} />;
    default:
      return <MoreHorizontal {...props} />;
  }
}

export async function geocodeGermanLocation(
  plz: string,
  city?: string,
  withJitter = false
): Promise<{ lat: number; lng: number } | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;
  const query = [plz.trim(), city?.trim(), 'Germany'].filter(Boolean).join(', ');
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
    query
  )}&components=country:DE&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;

  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status !== 'OK' || !data.results?.length) return null;

  let { lat, lng } = data.results[0].geometry.location;
  if (withJitter) {
    lat = Number((lat + (Math.random() - 0.5) * 0.004).toFixed(6));
    lng = Number((lng + (Math.random() - 0.5) * 0.006).toFixed(6));
  }
  return { lat, lng };
}
