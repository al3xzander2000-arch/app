/**
 * routing.ts
 *
 * Route calculation with two strategies:
 *
 * 1. OFFLINE  — our own A* pathfinder on real OSM data (findOfflineRoute).
 *               Respects one-ways, crosswalks, access restrictions, etc.
 *               Used whenever the user is in offline mode or OSRM is not set.
 *
 * 2. ONLINE   — OSRM HTTP API (public demo or self-hosted).
 *               Faster for long routes; used as fallback when offline fails.
 *
 * The active strategy is chosen automatically:
 *   - If offline pathfinding succeeds → use it (red route line).
 *   - If it fails (no graph data yet) → fall back to OSRM.
 *   - If both fail → throw to caller.
 */

import axios from 'axios';
import { Route, RouteOptions, RoutePoint, RouteStep } from '../types';
import { getKey } from './apiKeys';
import { findOfflineRoute } from './offlinePathfinder';

export type RouteSource = 'offline' | 'osrm';

export interface RouteResult {
  route: Route;
  source: RouteSource;
}

// ─── Main entry point ─────────────────────────────────────────────────────────

export async function calculateRoute(
  from: RoutePoint,
  to: RoutePoint,
  options: RouteOptions,
): Promise<RouteResult> {
  // Try offline A* first
  try {
    const route = await findOfflineRoute(from, to, options);
    return { route, source: 'offline' };
  } catch (offlineErr) {
    console.log('[routing] Offline pathfinder failed, trying OSRM:', offlineErr);
  }

  // Fall back to OSRM
  try {
    const route = await osrmRoute(from, to, options);
    return { route, source: 'osrm' };
  } catch (osrmErr) {
    throw new Error(
      'Could not calculate a route. Make sure you have downloaded the offline map for this area, or connect to the internet for online routing.',
    );
  }
}

// ─── OSRM fallback ────────────────────────────────────────────────────────────

type OsrmProfile = 'foot' | 'bike' | 'car';

function modeToProfile(mode: RouteOptions['mode']): OsrmProfile {
  switch (mode) {
    case 'walk':    return 'foot';
    case 'bike':    return 'bike';
    case 'drive':   return 'car';
    case 'transit': return 'car';
    default:        return 'foot';
  }
}

async function osrmRoute(
  from: RoutePoint,
  to: RoutePoint,
  options: RouteOptions,
): Promise<Route> {
  const base    = await getKey('osrm');
  const profile = modeToProfile(options.mode);
  const coords  = `${from.coordinates.longitude},${from.coordinates.latitude};${to.coordinates.longitude},${to.coordinates.latitude}`;

  const params: Record<string, string> = {
    overview: 'full',
    geometries: 'geojson',
    steps: 'true',
    annotations: 'false',
  };

  const excludes: string[] = [];
  if (options.avoidHighways) excludes.push('motorway');
  if (options.avoidTolls)    excludes.push('toll');
  if (options.avoidFerries)  excludes.push('ferry');
  if (excludes.length)       params.exclude = excludes.join(',');

  const { data } = await axios.get(
    `${base}/route/v1/${profile}/${coords}`,
    { params, timeout: 12000 },
  );

  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error(data.message ?? 'OSRM returned no route');
  }

  const raw = data.routes[0];
  const geometry = raw.geometry.coordinates.map(
    ([lng, lat]: [number, number]) => ({ latitude: lat, longitude: lng }),
  );

  const steps: RouteStep[] = raw.legs[0].steps.map((s: any) => ({
    instruction: humanize(s),
    distance: s.distance,
    duration: s.duration,
    coordinates: {
      latitude:  s.maneuver.location[1],
      longitude: s.maneuver.location[0],
    },
    maneuver: mapManeuver(s.maneuver.type, s.maneuver.modifier),
  }));

  return {
    id: `osrm_route_${Date.now()}`,
    from, to,
    distance: raw.distance,
    duration: raw.duration,
    options, geometry, steps,
    createdAt: Date.now(),
  };
}

// ─── Instruction helpers ──────────────────────────────────────────────────────

function humanize(step: any): string {
  const { type, modifier } = step.maneuver;
  const road = step.name ? `onto ${step.name}` : '';
  const dist = step.distance > 0 ? ` in ${fmt(step.distance)}` : '';

  switch (type) {
    case 'depart':     return `Head ${modifier ?? 'forward'} ${road}`;
    case 'arrive':     return 'You have arrived at your destination';
    case 'turn':
      if (modifier === 'left')         return `Turn left ${road}${dist}`;
      if (modifier === 'right')        return `Turn right ${road}${dist}`;
      if (modifier === 'sharp left')   return `Turn sharply left ${road}${dist}`;
      if (modifier === 'sharp right')  return `Turn sharply right ${road}${dist}`;
      if (modifier === 'slight left')  return `Bear left ${road}${dist}`;
      if (modifier === 'slight right') return `Bear right ${road}${dist}`;
      if (modifier === 'uturn')        return `Make a U-turn ${road}${dist}`;
      return `Continue straight ${road}${dist}`;
    case 'new name':   return `Continue ${road}${dist}`;
    case 'continue':   return `Continue straight ${road}${dist}`;
    case 'roundabout': return `Enter the roundabout, take exit ${step.maneuver.exit ?? ''}${dist}`;
    case 'merge':      return `Merge ${modifier ?? ''} ${road}${dist}`;
    case 'on ramp':    return `Take the ramp ${road}${dist}`;
    case 'off ramp':   return `Take the exit ${road}${dist}`;
    default:           return `Continue ${road}${dist}`;
  }
}

function mapManeuver(type: string, modifier?: string): RouteStep['maneuver'] {
  if (type === 'arrive')   return 'arrive';
  if (type === 'depart')   return 'depart';
  if (type === 'roundabout') return 'roundabout';
  if (modifier === 'left'  || modifier === 'sharp left'  || modifier === 'slight left')  return 'turn-left';
  if (modifier === 'right' || modifier === 'sharp right' || modifier === 'slight right') return 'turn-right';
  if (modifier === 'uturn') return 'u-turn';
  return 'straight';
}

function fmt(m: number): string {
  return m < 1000 ? `${Math.round(m/10)*10} m` : `${(m/1000).toFixed(1)} km`;
}
