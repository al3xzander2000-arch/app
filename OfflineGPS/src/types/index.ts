export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Address {
  id: string;
  name: string;
  address: string;
  coordinates: Coordinates;
  isFavorite: boolean;
  favoriteLabel?: string;
  createdAt: number;
}

export interface RoutePoint {
  coordinates: Coordinates;
  address: string;
  name?: string;
}

export interface RouteOptions {
  mode: 'walk' | 'bike' | 'drive' | 'transit';
  avoidBusyRoads: boolean;
  crossOnlyAtCrosswalks: boolean;
  preferParks: boolean;
  avoidStairs: boolean;
  wheelchairAccessible: boolean;
  avoidHighways: boolean;
  avoidTolls: boolean;
  avoidFerries: boolean;
  avoidUnpavedRoads: boolean;
  preferScenicRoutes: boolean;
}

export interface Route {
  id: string;
  from: RoutePoint;
  to: RoutePoint;
  distance: number;
  duration: number;
  options: RouteOptions;
  geometry: Coordinates[];
  steps: RouteStep[];
  createdAt: number;
}

export interface RouteStep {
  instruction: string;
  distance: number;
  duration: number;
  coordinates: Coordinates;
  maneuver: 'straight' | 'turn-left' | 'turn-right' | 'u-turn' | 'arrive' | 'depart' | 'roundabout';
}

export interface OfflineRegion {
  id: string;
  name: string;
  bounds: { north: number; south: number; east: number; west: number; };
  minZoom: number;
  maxZoom: number;
  sizeMb: number;
  downloaded: boolean;
  downloadProgress: number;
  downloadedAt?: number;
}

export interface SearchResult {
  id: string;
  name: string;
  address: string;
  coordinates: Coordinates;
  type: 'place' | 'address' | 'poi';
  distance?: number;
}

export interface AppSettings {
  avoidBusyRoads: boolean;
  crossOnlyAtCrosswalks: boolean;
  preferParks: boolean;
  avoidStairs: boolean;
  wheelchairAccessible: boolean;
  avoidHighways: boolean;
  avoidTolls: boolean;
  avoidFerries: boolean;
  avoidUnpavedRoads: boolean;
  preferScenicRoutes: boolean;
  voiceGuidance: boolean;
  autoReroute: boolean;
  nightMode: boolean;
  mapStyle: 'dark' | 'satellite' | 'classic' | 'terrain';
  units: 'metric' | 'imperial';
  keepScreenOn: boolean;
  gpsHighAccuracy: boolean;
  showSpeedLimit: boolean;
  showLaneGuidance: boolean;
}

export type RootStackParamList = {
  Main: undefined;
  Map: { destination?: RoutePoint };
  Search: { mode: 'destination' | 'origin' | 'favorite' };
  RouteOptions: { from: RoutePoint; to: RoutePoint };
  Navigation: { route: Route };
  AddFavorite: { address?: SearchResult };
  EditFavorite: { favorite: Address };
  DownloadRegion: undefined;
  Settings: undefined;
  ApiKeys: undefined;
};

export type BottomTabParamList = {
  MapTab: undefined;
  RoutesTab: undefined;
  FavoritesTab: undefined;
  DownloadsTab: undefined;
  SettingsTab: undefined;
};
