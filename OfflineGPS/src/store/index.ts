import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Address,
  AppSettings,
  Coordinates,
  OfflineRegion,
  Route,
  RouteOptions,
  SearchResult,
} from '../types';

// ─── Default Settings ────────────────────────────────────────────────────────

const defaultSettings: AppSettings = {
  avoidBusyRoads: true,
  crossOnlyAtCrosswalks: true,
  preferParks: false,
  avoidStairs: false,
  wheelchairAccessible: false,
  avoidHighways: false,
  avoidTolls: false,
  avoidFerries: false,
  avoidUnpavedRoads: false,
  preferScenicRoutes: false,
  voiceGuidance: true,
  autoReroute: true,
  nightMode: true,
  mapStyle: 'dark',
  units: 'metric',
  keepScreenOn: true,
  gpsHighAccuracy: true,
  showSpeedLimit: true,
  showLaneGuidance: true,
};

const defaultRouteOptions: RouteOptions = {
  mode: 'walk',
  avoidBusyRoads: true,
  crossOnlyAtCrosswalks: true,
  preferParks: false,
  avoidStairs: false,
  wheelchairAccessible: false,
  avoidHighways: false,
  avoidTolls: false,
  avoidFerries: false,
  avoidUnpavedRoads: false,
  preferScenicRoutes: false,
};

// ─── Store Interface ──────────────────────────────────────────────────────────

interface AppStore {
  // Location
  userLocation: Coordinates | null;
  locationError: string | null;
  setUserLocation: (loc: Coordinates) => void;
  setLocationError: (err: string | null) => void;

  // Settings
  settings: AppSettings;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  resetSettings: () => void;

  // Route options (per-session overrides)
  routeOptions: RouteOptions;
  updateRouteOption: <K extends keyof RouteOptions>(key: K, value: RouteOptions[K]) => void;
  syncRouteOptionsFromSettings: () => void;

  // Active route
  activeRoute: Route | null;
  setActiveRoute: (route: Route | null) => void;
  isNavigating: boolean;
  setIsNavigating: (v: boolean) => void;
  currentStepIndex: number;
  setCurrentStepIndex: (i: number) => void;

  // Favorites
  favorites: Address[];
  addFavorite: (fav: Omit<Address, 'id' | 'createdAt'>) => void;
  updateFavorite: (id: string, updates: Partial<Address>) => void;
  removeFavorite: (id: string) => void;
  toggleFavorite: (id: string) => void;

  // Search history
  searchHistory: SearchResult[];
  addToHistory: (result: SearchResult) => void;
  clearHistory: () => void;

  // Offline regions
  offlineRegions: OfflineRegion[];
  addOfflineRegion: (region: OfflineRegion) => void;
  updateRegionProgress: (id: string, progress: number) => void;
  markRegionDownloaded: (id: string) => void;
  removeOfflineRegion: (id: string) => void;
}

// ─── Store Implementation ─────────────────────────────────────────────────────

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      // Location
      userLocation: null,
      locationError: null,
      setUserLocation: loc => set({ userLocation: loc, locationError: null }),
      setLocationError: err => set({ locationError: err }),

      // Settings
      settings: defaultSettings,
      updateSetting: (key, value) =>
        set(state => ({ settings: { ...state.settings, [key]: value } })),
      resetSettings: () => set({ settings: defaultSettings }),

      // Route options
      routeOptions: defaultRouteOptions,
      updateRouteOption: (key, value) =>
        set(state => ({ routeOptions: { ...state.routeOptions, [key]: value } })),
      syncRouteOptionsFromSettings: () => {
        const s = get().settings;
        set(state => ({
          routeOptions: {
            ...state.routeOptions,
            avoidBusyRoads: s.avoidBusyRoads,
            crossOnlyAtCrosswalks: s.crossOnlyAtCrosswalks,
            preferParks: s.preferParks,
            avoidStairs: s.avoidStairs,
            wheelchairAccessible: s.wheelchairAccessible,
            avoidHighways: s.avoidHighways,
            avoidTolls: s.avoidTolls,
            avoidFerries: s.avoidFerries,
            avoidUnpavedRoads: s.avoidUnpavedRoads,
            preferScenicRoutes: s.preferScenicRoutes,
          },
        }));
      },

      // Active route
      activeRoute: null,
      setActiveRoute: route => set({ activeRoute: route }),
      isNavigating: false,
      setIsNavigating: v => set({ isNavigating: v }),
      currentStepIndex: 0,
      setCurrentStepIndex: i => set({ currentStepIndex: i }),

      // Favorites
      favorites: [],
      addFavorite: fav =>
        set(state => ({
          favorites: [
            ...state.favorites,
            {
              ...fav,
              id: `fav_${Date.now()}_${Math.random().toString(36).slice(2)}`,
              createdAt: Date.now(),
              isFavorite: true,
            },
          ],
        })),
      updateFavorite: (id, updates) =>
        set(state => ({
          favorites: state.favorites.map(f => (f.id === id ? { ...f, ...updates } : f)),
        })),
      removeFavorite: id =>
        set(state => ({ favorites: state.favorites.filter(f => f.id !== id) })),
      toggleFavorite: id =>
        set(state => ({
          favorites: state.favorites.map(f =>
            f.id === id ? { ...f, isFavorite: !f.isFavorite } : f,
          ),
        })),

      // Search history
      searchHistory: [],
      addToHistory: result =>
        set(state => {
          const filtered = state.searchHistory.filter(r => r.id !== result.id);
          return { searchHistory: [result, ...filtered].slice(0, 20) };
        }),
      clearHistory: () => set({ searchHistory: [] }),

      // Offline regions
      offlineRegions: [],
      addOfflineRegion: region =>
        set(state => ({ offlineRegions: [...state.offlineRegions, region] })),
      updateRegionProgress: (id, progress) =>
        set(state => ({
          offlineRegions: state.offlineRegions.map(r =>
            r.id === id ? { ...r, downloadProgress: progress } : r,
          ),
        })),
      markRegionDownloaded: id =>
        set(state => ({
          offlineRegions: state.offlineRegions.map(r =>
            r.id === id ? { ...r, downloaded: true, downloadProgress: 100, downloadedAt: Date.now() } : r,
          ),
        })),
      removeOfflineRegion: id =>
        set(state => ({
          offlineRegions: state.offlineRegions.filter(r => r.id !== id),
        })),
    }),
    {
      name: 'offline-gps-store',
      storage: createJSONStorage(() => AsyncStorage),
      // Don't persist transient state
      partialize: state => ({
        settings: state.settings,
        favorites: state.favorites,
        searchHistory: state.searchHistory,
        offlineRegions: state.offlineRegions,
      }),
    },
  ),
);
