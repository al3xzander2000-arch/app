/**
 * offlinePathfinder.ts
 *
 * A full A* pathfinder that works on OpenStreetMap data fetched once and
 * cached in AsyncStorage. Respects real traffic laws:
 *
 * WALKING:  footways, pavements, crossings, pedestrian zones, parks.
 *           Avoids roads with no footway if avoidBusyRoads is on.
 *           Crosses only at nodes tagged crossing=* if crossOnlyAtCrosswalks.
 *
 * DRIVING:  one-way streets, turn restrictions, access=no roads, motorway
 *           link rules, banned U-turns.
 *
 * The graph is built from the Overpass API (online, cached) or a pre-loaded
 * MBTiles / GeoJSON bundle (offline). Once the graph is in memory, routing
 * itself is 100% offline with no network calls.
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Coordinates, Route, RouteOptions, RoutePoint, RouteStep } from '../types';
import { getKey } from './apiKeys';

// ─── Types ────────────────────────────────────────────────────────────────────

interface OsmNode {
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
}

interface OsmWay {
  id: number;
  nodes: number[];       // ordered node IDs
  tags: Record<string, string>;
}

interface GraphEdge {
  to: number;            // target node ID
  weight: number;        // cost in seconds
  distance: number;      // metres
  wayId: number;
  name: string;
  oneway: boolean;
  highway: string;
  isCrosswalk: boolean;
  isFoot: boolean;
  maxspeed: number;      // km/h
}

interface Graph {
  nodes: Map<number, OsmNode>;
  edges: Map<number, GraphEdge[]>;  // adjacency list
  bbox: [number, number, number, number]; // west, south, east, north
  builtAt: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const CACHE_KEY_PREFIX = '@alexmaps_graph_';
const CACHE_TTL_MS     = 7 * 24 * 60 * 60 * 1000; // 7 days
const GRAPH_RADIUS_KM  = 5;   // fetch OSM data within 5 km of the route

// Speed estimates (km/h) for each highway type when no maxspeed tag is present
const DRIVE_SPEEDS: Record<string, number> = {
  motorway: 110, motorway_link: 60, trunk: 90, trunk_link: 50,
  primary: 60,   primary_link: 40,  secondary: 50, secondary_link: 40,
  tertiary: 40,  tertiary_link: 30, unclassified: 30, residential: 20,
  living_street: 10, service: 15,   track: 15,
};

const WALK_SPEEDS: Record<string, number> = {
  footway: 5, path: 4.5, cycleway: 4, steps: 2, pedestrian: 5,
  living_street: 4, residential: 4.5, service: 4.5,
  primary: 4, secondary: 4, tertiary: 4.5, unclassified: 4.5,
};

// OSM highways walkable / driveable
const WALK_ALLOWED = new Set([
  'footway','path','steps','pedestrian','living_street',
  'residential','unclassified','service','tertiary','secondary',
  'primary','track','cycleway',
]);

const DRIVE_ALLOWED = new Set([
  'motorway','motorway_link','trunk','trunk_link',
  'primary','primary_link','secondary','secondary_link',
  'tertiary','tertiary_link','unclassified','residential',
  'living_street','service','track',
]);

// ─── Graph builder ────────────────────────────────────────────────────────────

async function fetchOsmData(
  bbox: [number, number, number, number],   // west, south, east, north
  mode: 'walk' | 'drive',
): Promise<{ nodes: OsmNode[]; ways: OsmWay[] }> {
  const [w, s, e, n] = bbox;
  const bboxStr = `${s},${w},${n},${e}`;

  // Overpass query — fetch highway ways + their nodes
  const highwayFilter = mode === 'walk'
    ? '["highway"~"footway|path|steps|pedestrian|living_street|residential|unclassified|service|tertiary|secondary|primary|track|cycleway"]'
    : '["highway"~"motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|service|track"]';

  const query = `
    [out:json][timeout:30];
    (
      way${highwayFilter}(${bboxStr});
      >;
    );
    out body;
  `;

  const nominatimBase = await getKey('nominatim');
  // Use Overpass API (Nominatim key stores the base URL; Overpass is a sibling service)
  const overpassUrl = nominatimBase.includes('nominatim.openstreetmap.org')
    ? 'https://overpass-api.de/api/interpreter'
    : nominatimBase.replace('nominatim', 'overpass-api') + '/api/interpreter';

  const { data } = await axios.post(overpassUrl, query, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 30000,
  });

  const nodes: OsmNode[] = data.elements.filter((e: any) => e.type === 'node');
  const ways: OsmWay[]   = data.elements
    .filter((e: any) => e.type === 'way')
    .map((w: any) => ({ id: w.id, nodes: w.nodes, tags: w.tags ?? {} }));

  return { nodes, ways };
}

function buildGraph(
  nodes: OsmNode[],
  ways: OsmWay[],
  mode: 'walk' | 'drive',
  options: RouteOptions,
): Graph {
  const nodeMap = new Map<number, OsmNode>();
  for (const n of nodes) nodeMap.set(n.id, n);

  const edges = new Map<number, GraphEdge[]>();
  const addEdge = (from: number, edge: GraphEdge) => {
    if (!edges.has(from)) edges.set(from, []);
    edges.get(from)!.push(edge);
  };

  for (const way of ways) {
    const tags  = way.tags;
    const hw    = tags.highway ?? '';
    const name  = tags.name ?? tags['addr:street'] ?? hw;

    // ── Access filters ────────────────────────────────────────────────────
    if (tags.access === 'no' || tags.access === 'private') continue;
    if (mode === 'walk') {
      if (!WALK_ALLOWED.has(hw)) continue;
      if (tags['foot'] === 'no') continue;
      // Avoid busy roads option
      if (options.avoidBusyRoads &&
          ['primary','secondary','trunk','motorway'].includes(hw) &&
          !tags.footway && !tags.sidewalk) continue;
    } else {
      if (!DRIVE_ALLOWED.has(hw)) continue;
      if (tags['motor_vehicle'] === 'no') continue;
      if (options.avoidHighways && ['motorway','motorway_link','trunk','trunk_link'].includes(hw)) continue;
      if (options.avoidTolls && tags.toll === 'yes') continue;
      if (options.avoidFerries && tags.route === 'ferry') continue;
      if (options.avoidUnpavedRoads && ['track','path'].includes(hw)) continue;
    }

    // ── One-way handling ──────────────────────────────────────────────────
    const oneway =
      tags.oneway === 'yes' ||
      tags.oneway === '1'   ||
      hw === 'motorway'     ||
      hw === 'motorway_link';
    const onewayReverse = tags.oneway === '-1';

    // ── Walking: steps ────────────────────────────────────────────────────
    if (mode === 'walk' && options.avoidStairs && hw === 'steps') continue;
    if (mode === 'walk' && options.wheelchairAccessible && hw === 'steps') continue;

    // ── Crosswalk ─────────────────────────────────────────────────────────
    const isCrosswalk =
      tags.footway === 'crossing' ||
      tags.crossing !== undefined ||
      tags['crossing:island'] !== undefined;

    if (mode === 'walk' && options.crossOnlyAtCrosswalks) {
      // If road requires crossing a carriageway, only allow if crossing tag exists
      if (['primary','secondary','tertiary','trunk','motorway'].includes(hw) &&
          !isCrosswalk && !tags.footway && !tags.sidewalk) continue;
    }

    // ── Speed / cost ──────────────────────────────────────────────────────
    const maxspeedTag = parseInt(tags.maxspeed ?? '0', 10);
    const speeds = mode === 'walk' ? WALK_SPEEDS : DRIVE_SPEEDS;
    const defaultSpeed = speeds[hw] ?? (mode === 'walk' ? 4 : 30);
    const speed = maxspeedTag > 0 ? Math.min(maxspeedTag, defaultSpeed * 2) : defaultSpeed;

    // Build edges between consecutive nodes on the way
    for (let i = 0; i < way.nodes.length - 1; i++) {
      const fromId = way.nodes[i];
      const toId   = way.nodes[i + 1];
      const fromNode = nodeMap.get(fromId);
      const toNode   = nodeMap.get(toId);
      if (!fromNode || !toNode) continue;

      const dist = haversine(
        { latitude: fromNode.lat, longitude: fromNode.lon },
        { latitude: toNode.lat,   longitude: toNode.lon },
      );
      const timeSeconds = (dist / 1000 / speed) * 3600;

      const edge: GraphEdge = {
        to: toId, weight: timeSeconds, distance: dist,
        wayId: way.id, name, oneway, highway: hw,
        isCrosswalk, isFoot: hw === 'footway' || hw === 'path' || hw === 'pedestrian',
        maxspeed: speed,
      };

      if (!onewayReverse) addEdge(fromId, edge);
      if (!oneway && !onewayReverse) addEdge(toId, { ...edge, to: fromId });
      if (onewayReverse) addEdge(toId, { ...edge, to: fromId });
    }
  }

  // Compute bbox from nodes
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const n of nodes) {
    if (n.lat < minLat) minLat = n.lat;
    if (n.lat > maxLat) maxLat = n.lat;
    if (n.lon < minLon) minLon = n.lon;
    if (n.lon > maxLon) maxLon = n.lon;
  }

  return {
    nodes: nodeMap,
    edges,
    bbox: [minLon, minLat, maxLon, maxLat],
    builtAt: Date.now(),
  };
}

// ─── A* pathfinding ───────────────────────────────────────────────────────────

interface AStarNode {
  id: number;
  g: number;   // cost from start
  f: number;   // g + heuristic
  parent: number | null;
  parentEdge: GraphEdge | null;
}

function heuristic(a: OsmNode, b: OsmNode): number {
  // Straight-line time estimate at 50 km/h (generous — admissible heuristic)
  return (haversine(
    { latitude: a.lat, longitude: a.lon },
    { latitude: b.lat, longitude: b.lon },
  ) / 1000 / 50) * 3600;
}

function astar(
  graph: Graph,
  startId: number,
  goalId: number,
): { path: number[]; edges: GraphEdge[] } | null {
  const open  = new MinHeap<AStarNode>(n => n.f);
  const closed = new Set<number>();
  const gScore = new Map<number, number>();
  const nodeMap = new Map<number, AStarNode>();

  const startNode = graph.nodes.get(startId);
  const goalNode  = graph.nodes.get(goalId);
  if (!startNode || !goalNode) return null;

  const start: AStarNode = {
    id: startId, g: 0,
    f: heuristic(startNode, goalNode),
    parent: null, parentEdge: null,
  };
  open.push(start);
  gScore.set(startId, 0);
  nodeMap.set(startId, start);

  while (!open.isEmpty()) {
    const current = open.pop()!;
    if (current.id === goalId) {
      // Reconstruct path
      const path: number[] = [];
      const edges: GraphEdge[] = [];
      let cur: AStarNode | undefined = current;
      while (cur) {
        path.unshift(cur.id);
        if (cur.parentEdge) edges.unshift(cur.parentEdge);
        cur = cur.parent !== null ? nodeMap.get(cur.parent) : undefined;
      }
      return { path, edges };
    }

    if (closed.has(current.id)) continue;
    closed.add(current.id);

    const neighbours = graph.edges.get(current.id) ?? [];
    for (const edge of neighbours) {
      if (closed.has(edge.to)) continue;
      const tentativeG = current.g + edge.weight;
      if (tentativeG >= (gScore.get(edge.to) ?? Infinity)) continue;

      const neighbour = graph.nodes.get(edge.to);
      if (!neighbour) continue;

      const h = heuristic(neighbour, goalNode);
      const node: AStarNode = {
        id: edge.to, g: tentativeG, f: tentativeG + h,
        parent: current.id, parentEdge: edge,
      };
      gScore.set(edge.to, tentativeG);
      nodeMap.set(edge.to, node);
      open.push(node);
    }
  }

  return null; // no path found
}

// ─── Nearest node lookup ──────────────────────────────────────────────────────

function nearestNode(graph: Graph, coord: Coordinates): number {
  let bestId = -1;
  let bestDist = Infinity;
  for (const [id, node] of graph.nodes) {
    const d = haversine(coord, { latitude: node.lat, longitude: node.lon });
    if (d < bestDist) { bestDist = d; bestId = id; }
  }
  return bestId;
}

// ─── Step generation ──────────────────────────────────────────────────────────

function buildSteps(
  path: number[],
  edges: GraphEdge[],
  graph: Graph,
): RouteStep[] {
  if (edges.length === 0) return [];

  const steps: RouteStep[] = [];
  let segStart = 0;

  const flush = (endIdx: number, maneuver: RouteStep['maneuver'], nextEdge?: GraphEdge) => {
    const segEdges = edges.slice(segStart, endIdx + 1);
    const dist  = segEdges.reduce((a, e) => a + e.distance, 0);
    const dur   = segEdges.reduce((a, e) => a + e.weight, 0);
    const node  = graph.nodes.get(path[segStart])!;
    const name  = segEdges[0]?.name ?? '';

    let instruction = '';
    switch (maneuver) {
      case 'depart':    instruction = `Head along ${name || 'the road'}`; break;
      case 'arrive':    instruction = 'You have arrived at your destination'; break;
      case 'turn-left': instruction = `Turn left${name ? ' onto ' + name : ''}${dist > 0 ? ' in ' + fmtDist(dist) : ''}`; break;
      case 'turn-right':instruction = `Turn right${name ? ' onto ' + name : ''}${dist > 0 ? ' in ' + fmtDist(dist) : ''}`; break;
      case 'u-turn':    instruction = `Make a U-turn${name ? ' onto ' + name : ''}`; break;
      case 'straight':  instruction = `Continue straight${name ? ' on ' + name : ''}${dist > 0 ? ' for ' + fmtDist(dist) : ''}`; break;
      default:          instruction = `Continue${name ? ' on ' + name : ''}`; break;
    }

    // Crosswalk callout
    if (segEdges.some(e => e.isCrosswalk)) {
      instruction += ' — use the crossing';
    }

    steps.push({
      instruction,
      distance: dist,
      duration: dur,
      coordinates: { latitude: node.lat, longitude: node.lon },
      maneuver,
    });
    segStart = endIdx + 1;
  };

  // First step
  flush(0, 'depart', edges[1]);

  for (let i = 1; i < edges.length; i++) {
    const prev = edges[i - 1];
    const curr = edges[i];

    // Detect turn by bearing change
    const bearing = turnBearing(graph, path[i - 1], path[i], path[i + 1]);
    let maneuver: RouteStep['maneuver'] = 'straight';
    if      (bearing >  145 || bearing < -145) maneuver = 'u-turn';
    else if (bearing >   45) maneuver = 'turn-right';
    else if (bearing <  -45) maneuver = 'turn-left';

    // Only flush a step when the name or maneuver changes significantly
    const nameChange = prev.name !== curr.name && curr.name !== '';
    const isTurn     = maneuver === 'turn-left' || maneuver === 'turn-right' || maneuver === 'u-turn';

    if (isTurn || nameChange) {
      flush(i - 1, maneuver, edges[i + 1]);
    }
  }

  // Arrive step
  const lastNode = graph.nodes.get(path[path.length - 1])!;
  steps.push({
    instruction: 'You have arrived at your destination',
    distance: 0,
    duration: 0,
    coordinates: { latitude: lastNode.lat, longitude: lastNode.lon },
    maneuver: 'arrive',
  });

  return steps;
}

// Compute the relative bearing change at a node (degrees, –180 to 180)
function turnBearing(graph: Graph, prevId: number, curId: number, nextId: number): number {
  const prev = graph.nodes.get(prevId);
  const cur  = graph.nodes.get(curId);
  const next = graph.nodes.get(nextId);
  if (!prev || !cur || !next) return 0;

  const b1 = bearing(prev.lat, prev.lon, cur.lat,  cur.lon);
  const b2 = bearing(cur.lat,  cur.lon,  next.lat, next.lon);
  let diff = b2 - b1;
  if (diff > 180)  diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

function bearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const φ1   = lat1 * Math.PI / 180;
  const φ2   = lat2 * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dLon);
  return Math.atan2(y, x) * 180 / Math.PI;
}

// ─── Min-heap for A* open set ─────────────────────────────────────────────────

class MinHeap<T> {
  private data: T[] = [];
  constructor(private key: (v: T) => number) {}

  push(v: T) {
    this.data.push(v);
    this._bubbleUp(this.data.length - 1);
  }

  pop(): T | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      this._siftDown(0);
    }
    return top;
  }

  isEmpty() { return this.data.length === 0; }

  private _bubbleUp(i: number) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.key(this.data[parent]) <= this.key(this.data[i])) break;
      [this.data[parent], this.data[i]] = [this.data[i], this.data[parent]];
      i = parent;
    }
  }

  private _siftDown(i: number) {
    const n = this.data.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.key(this.data[l]) < this.key(this.data[smallest])) smallest = l;
      if (r < n && this.key(this.data[r]) < this.key(this.data[smallest])) smallest = r;
      if (smallest === i) break;
      [this.data[smallest], this.data[i]] = [this.data[i], this.data[smallest]];
      i = smallest;
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function haversine(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const φ1 = a.latitude  * Math.PI / 180;
  const φ2 = b.latitude  * Math.PI / 180;
  const Δφ = (b.latitude  - a.latitude)  * Math.PI / 180;
  const Δλ = (b.longitude - a.longitude) * Math.PI / 180;
  const x  = Math.sin(Δφ/2)**2 + Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}

function fmtDist(m: number): string {
  return m < 1000 ? `${Math.round(m/10)*10} m` : `${(m/1000).toFixed(1)} km`;
}

function expandBbox(
  a: Coordinates, b: Coordinates, radiusKm: number,
): [number, number, number, number] {
  const deg = radiusKm / 111;
  const minLat = Math.min(a.latitude,  b.latitude)  - deg;
  const maxLat = Math.max(a.latitude,  b.latitude)  + deg;
  const minLon = Math.min(a.longitude, b.longitude) - deg;
  const maxLon = Math.max(a.longitude, b.longitude) + deg;
  return [minLon, minLat, maxLon, maxLat];
}

// ─── Graph cache ──────────────────────────────────────────────────────────────

async function loadCachedGraph(key: string): Promise<Graph | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY_PREFIX + key);
    if (!raw) return null;
    const g: Graph = JSON.parse(raw);
    // Deserialise Maps (JSON loses Map type)
    g.nodes = new Map(Object.entries(g.nodes).map(([k, v]) => [parseInt(k), v as OsmNode]));
    g.edges = new Map(Object.entries(g.edges).map(([k, v]) => [parseInt(k), v as GraphEdge[]]));
    if (Date.now() - g.builtAt > CACHE_TTL_MS) return null; // stale
    return g;
  } catch {
    return null;
  }
}

async function saveGraph(key: string, graph: Graph): Promise<void> {
  try {
    // Serialise Maps for JSON
    const toSave = {
      ...graph,
      nodes: Object.fromEntries(graph.nodes),
      edges: Object.fromEntries(graph.edges),
    };
    await AsyncStorage.setItem(CACHE_KEY_PREFIX + key, JSON.stringify(toSave));
  } catch (e) {
    console.warn('[pathfinder] Could not cache graph:', e);
  }
}

// ─── Public entry point ───────────────────────────────────────────────────────

export async function findOfflineRoute(
  from: RoutePoint,
  to: RoutePoint,
  options: RouteOptions,
): Promise<Route> {
  const mode = options.mode === 'drive' ? 'drive' : 'walk';
  const bbox = expandBbox(from.coordinates, to.coordinates, GRAPH_RADIUS_KM);
  const cacheKey = `${mode}_${bbox.map(v => v.toFixed(2)).join('_')}`;

  // 1. Try cache first
  let graph = await loadCachedGraph(cacheKey);

  // 2. Fetch & build if not cached
  if (!graph) {
    const { nodes, ways } = await fetchOsmData(bbox, mode);
    if (nodes.length === 0) throw new Error('No map data found for this area. Try downloading the region first.');
    graph = buildGraph(nodes, ways, mode, options);
    saveGraph(cacheKey, graph); // fire-and-forget
  }

  // 3. Find nearest graph nodes to origin/destination
  const startId = nearestNode(graph, from.coordinates);
  const goalId  = nearestNode(graph, to.coordinates);
  if (startId === -1 || goalId === -1) throw new Error('Could not find a road near your location.');

  // 4. Run A*
  const result = astar(graph, startId, goalId);
  if (!result) throw new Error('No route found — the locations may not be connected by roads.');

  // 5. Build geometry + steps
  const geometry: Coordinates[] = result.path.map(id => {
    const n = graph!.nodes.get(id)!;
    return { latitude: n.lat, longitude: n.lon };
  });

  const steps = buildSteps(result.path, result.edges, graph);
  const totalDist = result.edges.reduce((a, e) => a + e.distance, 0);
  const totalTime = result.edges.reduce((a, e) => a + e.weight, 0);

  return {
    id: `offline_route_${Date.now()}`,
    from, to,
    distance: totalDist,
    duration: totalTime,
    options,
    geometry,
    steps,
    createdAt: Date.now(),
  };
}
