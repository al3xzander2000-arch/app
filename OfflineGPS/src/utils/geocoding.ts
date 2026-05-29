import axios from 'axios';
import { Coordinates, SearchResult } from '../types';
import { getKey } from './apiKeys';

export async function searchAddress(
  query: string,
  near?: Coordinates,
): Promise<SearchResult[]> {
  const base = await getKey('nominatim');
  try {
    const params: Record<string, string | number> = {
      q: query, format: 'json', addressdetails: 1, limit: 10,
    };
    if (near) {
      const d = 0.5;
      params.viewbox = `${near.longitude - d},${near.latitude - d},${near.longitude + d},${near.latitude + d}`;
      params.bounded = 0;
    }
    const { data } = await axios.get(`${base}/search`, {
      params,
      headers: { 'Accept-Language': 'en', 'User-Agent': 'AlexMaps/1.0' },
      timeout: 8000,
    });
    return data.map((item: any) => ({
      id: `nom_${item.place_id}`,
      name: item.name || item.display_name.split(',')[0].trim(),
      address: item.display_name,
      coordinates: { latitude: parseFloat(item.lat), longitude: parseFloat(item.lon) },
      type: mapOsmType(item.type, item.class),
    }));
  } catch (err) {
    console.warn('[Geocoding] Search failed:', err);
    return [];
  }
}

export async function reverseGeocode(coords: Coordinates): Promise<string> {
  const base = await getKey('nominatim');
  try {
    const { data } = await axios.get(`${base}/reverse`, {
      params: { lat: coords.latitude, lon: coords.longitude, format: 'json', addressdetails: 1 },
      headers: { 'Accept-Language': 'en', 'User-Agent': 'AlexMaps/1.0' },
      timeout: 8000,
    });
    return data.display_name ?? coordStr(coords);
  } catch {
    return coordStr(coords);
  }
}

function mapOsmType(type: string, cls: string): SearchResult['type'] {
  if (cls === 'place' || cls === 'boundary') return 'place';
  if (cls === 'highway' || cls === 'building') return 'address';
  return 'poi';
}

function coordStr(c: Coordinates) {
  return `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`;
}

export function haversineDistance(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const φ1 = (a.latitude * Math.PI) / 180;
  const φ2 = (b.latitude * Math.PI) / 180;
  const Δφ = ((b.latitude - a.latitude) * Math.PI) / 180;
  const Δλ = ((b.longitude - a.longitude) * Math.PI) / 180;
  const x = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}
