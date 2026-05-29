import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, StatusBar, Animated,
} from 'react-native';
import MapLibreGL from '@maplibre/maplibre-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { useAppStore } from '../store';
import { useLocation } from '../hooks/useLocation';
import { calculateRoute, RouteSource } from '../utils/routing';
import { formatDistance, formatDuration } from '../utils/geocoding';
import { getKey, maptilerStyleUrl } from '../utils/apiKeys';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';

// Fallback style using free OSM raster tiles (no key required)
const OSM_RASTER_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: 'raster' as const,
      tiles: ['https://a.tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
    },
  },
  layers: [{ id: 'osm', type: 'raster' as const, source: 'osm' }],
};

type Props = NativeStackScreenProps<RootStackParamList, 'Map'>;

export default function MapScreen({ navigation, route }: Props) {
  const destination = route.params?.destination;

  const cameraRef = useRef<MapLibreGL.Camera>(null);
  const { userLocation } = useLocation();

  const activeRoute    = useAppStore(s => s.activeRoute);
  const setActiveRoute = useAppStore(s => s.setActiveRoute);
  const routeOptions   = useAppStore(s => s.routeOptions);
  const syncOptions    = useAppStore(s => s.syncRouteOptionsFromSettings);

  const [calculating, setCalculating] = useState(false);
  const [routeError,  setRouteError]  = useState<string | null>(null);
  const [routeSource, setRouteSource] = useState<RouteSource>('offline');
  const [mapStyle,    setMapStyle]    = useState<object | string>(OSM_RASTER_STYLE);

  const routeBarAnim = useRef(new Animated.Value(0)).current;

  // Load MapTiler key and set map style
  useEffect(() => {
    getKey('maptiler').then(key => {
      if (key) setMapStyle(maptilerStyleUrl(key));
      // else keep OSM raster fallback
    });
  }, []);

  useEffect(() => { syncOptions(); }, [syncOptions]);

  // Centre on user when location first arrives
  useEffect(() => {
    if (userLocation && cameraRef.current && !activeRoute) {
      cameraRef.current.setCamera({
        centerCoordinate: [userLocation.longitude, userLocation.latitude],
        zoomLevel: 15,
        animationDuration: 800,
      });
    }
  }, [userLocation, activeRoute]);

  // Auto-calculate when a destination is passed in
  useEffect(() => {
    if (destination && userLocation) calcRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination]);

  const calcRoute = useCallback(async () => {
    if (!userLocation || !destination) return;
    setCalculating(true);
    setRouteError(null);
    try {
      const from = { coordinates: userLocation, address: 'Current location', name: 'My location' };
      const result = await calculateRoute(from, destination, routeOptions);
      setActiveRoute(result.route);
      setRouteSource(result.source);

      if (cameraRef.current && result.route.geometry.length > 1) {
        const lngs = result.route.geometry.map(c => c.longitude);
        const lats  = result.route.geometry.map(c => c.latitude);
        cameraRef.current.fitBounds(
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
          [80, 80, 200, 80], 600,
        );
      }

      Animated.spring(routeBarAnim, { toValue: 1, useNativeDriver: true, friction: 8 }).start();
    } catch (e: any) {
      setRouteError(e?.message ?? 'Could not calculate route');
    } finally {
      setCalculating(false);
    }
  }, [userLocation, destination, routeOptions, setActiveRoute, routeBarAnim]);

  const clearRoute = () => {
    setActiveRoute(null);
    Animated.timing(routeBarAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    if (userLocation) {
      cameraRef.current?.setCamera({
        centerCoordinate: [userLocation.longitude, userLocation.latitude],
        zoomLevel: 15, animationDuration: 600,
      });
    }
  };

  // Route line — RED for offline A* routes, BLUE for OSRM fallback
  const routeLineColor = routeSource === 'offline' ? '#FF3B3B' : Colors.blue;
  const routeCasingColor = routeSource === 'offline' ? '#7a0000' : Colors.bg0;

  const routeGeoJSON: GeoJSON.Feature | null = activeRoute ? {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: activeRoute.geometry.map(c => [c.longitude, c.latitude]),
    },
    properties: {},
  } : null;

  const destGeoJSON: GeoJSON.Feature | null = destination ? {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [destination.coordinates.longitude, destination.coordinates.latitude],
    },
    properties: { name: destination.name ?? 'Destination' },
  } : null;

  const routeBarTranslate = routeBarAnim.interpolate({
    inputRange: [0, 1], outputRange: [140, 0],
  });

  const modeEmoji = { walk: '🚶', bike: '🚴', drive: '🚗', transit: '🚌' };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Map */}
      <MapLibreGL.MapView
        style={styles.map}
        styleJSON={typeof mapStyle === 'string' ? undefined : JSON.stringify(mapStyle)}
        styleURL={typeof mapStyle === 'string' ? mapStyle : undefined}
        logoEnabled={false}
        attributionEnabled={false}
        compassEnabled
        compassViewPosition={3}>

        <MapLibreGL.Camera ref={cameraRef} />

        <MapLibreGL.UserLocation
          visible animated renderMode="native" androidRenderMode="gps" />

        {/* Route line */}
        {routeGeoJSON && (
          <MapLibreGL.ShapeSource id="routeSource" shape={routeGeoJSON}>
            {/* Dark casing */}
            <MapLibreGL.LineLayer
              id="routeCasing"
              style={{
                lineColor: routeCasingColor,
                lineWidth: 9,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            {/* Main coloured line — RED = offline A*, BLUE = OSRM */}
            <MapLibreGL.LineLayer
              id="routeLine"
              style={{
                lineColor: routeLineColor,
                lineWidth: 5.5,
                lineCap: 'round',
                lineJoin: 'round',
                lineDasharray:
                  routeOptions.mode === 'walk' ? [1, 0] : undefined,
              }}
            />
          </MapLibreGL.ShapeSource>
        )}

        {/* Destination pin */}
        {destGeoJSON && (
          <MapLibreGL.ShapeSource id="destSource" shape={destGeoJSON}>
            <MapLibreGL.CircleLayer
              id="destGlow"
              style={{
                circleColor: routeLineColor,
                circleRadius: 18,
                circleOpacity: 0.2,
              }}
            />
            <MapLibreGL.CircleLayer
              id="destDot"
              style={{
                circleColor: routeLineColor,
                circleRadius: 8,
                circleStrokeWidth: 2.5,
                circleStrokeColor: Colors.white,
              }}
            />
          </MapLibreGL.ShapeSource>
        )}
      </MapLibreGL.MapView>

      {/* Search bar */}
      <View style={styles.searchBar}>
        <TouchableOpacity
          style={styles.searchInput}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('Search', { mode: 'destination' })}>
          <Text style={styles.searchIcon}>🔍</Text>
          <Text style={styles.searchPlaceholder} numberOfLines={1}>
            {destination?.name ?? 'Search for a place or address…'}
          </Text>
          {destination && (
            <TouchableOpacity
              onPress={clearRoute}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.searchClear}>✕</Text>
            </TouchableOpacity>
          )}
        </TouchableOpacity>
      </View>

      {/* Offline badge */}
      <View style={styles.offlineBadge}>
        <View style={styles.offlineDot} />
        <Text style={styles.offlineText}>Offline mode</Text>
      </View>

      {/* Map controls */}
      <View style={styles.mapControls}>
        <TouchableOpacity
          style={styles.ctrlBtn}
          onPress={() => navigation.navigate('Settings')}>
          <Text>⚙️</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.ctrlBtn, styles.locateBtn]}
          onPress={() => {
            if (userLocation) {
              cameraRef.current?.setCamera({
                centerCoordinate: [userLocation.longitude, userLocation.latitude],
                zoomLevel: 16, animationDuration: 600,
              });
            }
          }}>
          <Text>📍</Text>
        </TouchableOpacity>
      </View>

      {/* Calculating spinner */}
      {calculating && (
        <View style={styles.calcOverlay}>
          <ActivityIndicator color={Colors.blue} size="small" />
          <Text style={styles.calcText}>Calculating route…</Text>
        </View>
      )}

      {/* Route error */}
      {routeError && !calculating && (
        <View style={styles.errorBadge}>
          <Text style={styles.errorText} numberOfLines={2}>⚠ {routeError}</Text>
          <TouchableOpacity onPress={calcRoute}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Route summary bar */}
      {activeRoute && !calculating && (
        <Animated.View
          style={[
            styles.routeBar,
            { transform: [{ translateY: routeBarTranslate }] },
          ]}>

          {/* Source badge */}
          <View style={[
            styles.sourceBadge,
            { backgroundColor: routeSource === 'offline' ? 'rgba(255,59,59,0.15)' : Colors.blueAlpha },
            { borderColor: routeSource === 'offline' ? '#FF3B3B' : Colors.blue },
          ]}>
            <View style={[
              styles.sourceDot,
              { backgroundColor: routeSource === 'offline' ? '#FF3B3B' : Colors.blue },
            ]} />
            <Text style={[
              styles.sourceText,
              { color: routeSource === 'offline' ? '#FF3B3B' : Colors.blue },
            ]}>
              {routeSource === 'offline'
                ? '🗺 Offline A* route · respects all traffic laws'
                : '🌐 Online OSRM route'}
            </Text>
          </View>

          {/* Stats */}
          <View style={styles.routeStats}>
            <View style={styles.routeStat}>
              <Text style={[styles.routeStatVal, { color: routeLineColor }]}>
                {formatDistance(activeRoute.distance)}
              </Text>
              <Text style={styles.routeStatLbl}>Distance</Text>
            </View>
            <View style={styles.routeStatDivider} />
            <View style={styles.routeStat}>
              <Text style={[styles.routeStatVal, { color: routeLineColor }]}>
                {formatDuration(activeRoute.duration)}
              </Text>
              <Text style={styles.routeStatLbl}>Est. time</Text>
            </View>
            <View style={styles.routeStatDivider} />
            <View style={styles.routeStat}>
              <Text style={{ fontSize: 22 }}>{modeEmoji[routeOptions.mode]}</Text>
              <Text style={styles.routeStatLbl}>Mode</Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.routeActions}>
            <TouchableOpacity style={styles.clearBtn} onPress={clearRoute}>
              <Text style={styles.clearBtnText}>✕  Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.goBtn, { backgroundColor: routeLineColor }]}
              onPress={() => navigation.navigate('Navigation', { route: activeRoute })}>
              <Text style={styles.goBtnText}>▶  Start</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg1 },
  map:       { flex: 1 },

  searchBar: {
    position: 'absolute', top: 48,
    left: Spacing.md, right: Spacing.md,
  },
  searchInput: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.bg2, borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md, height: 48,
    gap: Spacing.sm, borderWidth: 0.5, borderColor: Colors.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 10, elevation: 8,
  },
  searchIcon:        { fontSize: 15 },
  searchPlaceholder: { flex: 1, color: Colors.text2, fontSize: 14 },
  searchClear:       { color: Colors.text3, fontSize: 16, padding: 4 },

  offlineBadge: {
    position: 'absolute', top: 110, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.bg2, borderRadius: Radius.pill,
    borderWidth: 0.5, borderColor: Colors.border,
    paddingHorizontal: 12, paddingVertical: 5,
  },
  offlineDot:  { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.green },
  offlineText: { color: Colors.text2, fontSize: 11 },

  mapControls: {
    position: 'absolute', right: Spacing.md, bottom: 180,
    gap: Spacing.sm,
  },
  ctrlBtn: {
    width: 44, height: 44, borderRadius: Radius.md,
    backgroundColor: Colors.bg2, borderWidth: 0.5, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  locateBtn: { backgroundColor: 'rgba(74,158,255,0.15)', borderColor: Colors.blue },

  calcOverlay: {
    position: 'absolute', bottom: 130, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bg2, borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderWidth: 0.5, borderColor: Colors.border,
  },
  calcText: { color: Colors.text1, fontSize: 13 },

  errorBadge: {
    position: 'absolute', bottom: 130,
    left: Spacing.lg, right: Spacing.lg,
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,90,90,0.12)',
    borderRadius: Radius.lg, borderWidth: 0.5, borderColor: Colors.red,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  errorText:  { color: Colors.red, fontSize: 12, flex: 1 },
  retryText:  { color: Colors.blue, fontSize: 13, fontWeight: Fonts.medium },

  routeBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.bg2,
    borderTopWidth: 0.5, borderTopColor: Colors.border,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    padding: Spacing.md, gap: Spacing.sm,
  },

  sourceBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: Radius.pill, borderWidth: 0.5,
    paddingHorizontal: 10, paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  sourceDot:  { width: 7, height: 7, borderRadius: 4 },
  sourceText: { fontSize: 11, fontWeight: Fonts.medium },

  routeStats: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', paddingVertical: Spacing.sm,
  },
  routeStat:        { flex: 1, alignItems: 'center', gap: 3 },
  routeStatVal:     { fontSize: 20, fontWeight: Fonts.bold },
  routeStatLbl:     { color: Colors.text3, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  routeStatDivider: { width: 0.5, height: 36, backgroundColor: Colors.border },

  routeActions: { flexDirection: 'row', gap: Spacing.sm, paddingBottom: Spacing.sm },
  clearBtn: {
    flex: 1, borderWidth: 0.5, borderColor: Colors.border,
    borderRadius: Radius.lg, paddingVertical: 13, alignItems: 'center',
  },
  clearBtnText: { color: Colors.text2, fontWeight: Fonts.medium, fontSize: 14 },
  goBtn: {
    flex: 2, borderRadius: Radius.lg,
    paddingVertical: 14, alignItems: 'center',
  },
  goBtnText: { color: Colors.white, fontWeight: Fonts.bold, fontSize: 16 },
});
