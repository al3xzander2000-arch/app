import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Vibration,
} from 'react-native';
import MapLibreGL from '@maplibre/maplibre-react-native';
import Tts from 'react-native-tts';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList, RouteStep } from '../types';
import { useAppStore } from '../store';
import { useLocation } from '../hooks/useLocation';
import { haversineDistance, formatDistance, formatDuration } from '../utils/geocoding';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Navigation'>;

const STEP_TRIGGER_DISTANCE = 30; // metres — speak instruction when within 30m of step

const MANEUVER_ICONS: Record<RouteStep['maneuver'], string> = {
  'straight':   '⬆',
  'turn-left':  '↰',
  'turn-right': '↱',
  'u-turn':     '↩',
  'arrive':     '🏁',
  'depart':     '▶',
  'roundabout': '🔄',
};

export default function NavigationScreen({ navigation, route }: Props) {
  const { route: navRoute } = route.params;
  const { userLocation } = useLocation();
  const settings = useAppStore(s => s.settings);

  const cameraRef = useRef<MapLibreGL.Camera>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [distToNext, setDistToNext] = useState<number | null>(null);
  const [remainingDist, setRemainingDist] = useState(navRoute.distance);
  const [remainingTime, setRemainingTime] = useState(navRoute.duration);
  const spokenSteps = useRef(new Set<number>());

  const currentStep: RouteStep | undefined = navRoute.steps[stepIndex];
  const nextStep: RouteStep | undefined    = navRoute.steps[stepIndex + 1];

  // Init TTS
  useEffect(() => {
    Tts.setDefaultLanguage('en-US');
    Tts.setDefaultRate(0.5);
    if (settings.voiceGuidance) {
      Tts.speak('Navigation started. ' + (navRoute.steps[0]?.instruction ?? ''));
    }
    return () => Tts.stop();
  }, []);

  // Track progress along route
  useEffect(() => {
    if (!userLocation || !currentStep) return;

    const distToStep = haversineDistance(userLocation, currentStep.coordinates);
    setDistToNext(distToStep);

    // Speak upcoming instruction
    if (
      nextStep &&
      distToStep < STEP_TRIGGER_DISTANCE &&
      !spokenSteps.current.has(stepIndex) &&
      settings.voiceGuidance
    ) {
      spokenSteps.current.add(stepIndex);
      Vibration.vibrate(100);
      Tts.speak(nextStep.instruction);
    }

    // Advance to next step
    if (distToStep < 15 && stepIndex < navRoute.steps.length - 1) {
      setStepIndex(i => i + 1);
    }

    // Update remaining estimates
    const totalPassed = navRoute.steps
      .slice(0, stepIndex)
      .reduce((acc, s) => acc + s.distance, 0);
    setRemainingDist(Math.max(0, navRoute.distance - totalPassed));
    setRemainingTime(
      Math.max(0, (navRoute.distance - totalPassed) / navRoute.distance * navRoute.duration),
    );

    // Follow user on map
    cameraRef.current?.setCamera({
      centerCoordinate: [userLocation.longitude, userLocation.latitude],
      zoomLevel: 17,
      animationDuration: 500,
    });
  }, [userLocation, currentStep, nextStep, stepIndex, settings.voiceGuidance, navRoute]);

  const handleStop = useCallback(() => {
    Tts.stop();
    navigation.goBack();
  }, [navigation]);

  const routeGeoJSON: GeoJSON.Feature = {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: navRoute.geometry.map(c => [c.longitude, c.latitude]),
    },
    properties: {},
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Map */}
      <MapLibreGL.MapView
        style={styles.map}
        logoEnabled={false}
        attributionEnabled={false}>
        <MapLibreGL.Camera ref={cameraRef} followUserLocation followUserMode="compass" />
        <MapLibreGL.UserLocation visible animated renderMode="native" androidRenderMode="gps" />
        <MapLibreGL.ShapeSource id="navRoute" shape={routeGeoJSON}>
          <MapLibreGL.LineLayer
            id="navLineCasing"
            style={{ lineColor: Colors.bg0, lineWidth: 9, lineCap: 'round', lineJoin: 'round' }}
          />
          <MapLibreGL.LineLayer
            id="navLine"
            style={{ lineColor: Colors.blue, lineWidth: 6, lineCap: 'round', lineJoin: 'round' }}
          />
        </MapLibreGL.ShapeSource>
      </MapLibreGL.MapView>

      {/* Top instruction banner */}
      <View style={styles.banner}>
        <View style={styles.bannerManeuver}>
          <Text style={styles.bannerManeuverIcon}>
            {currentStep ? MANEUVER_ICONS[currentStep.maneuver] : '▶'}
          </Text>
        </View>
        <View style={styles.bannerText}>
          <Text style={styles.bannerInstruction} numberOfLines={2}>
            {currentStep?.instruction ?? 'Follow the route'}
          </Text>
          {distToNext !== null && (
            <Text style={styles.bannerDist}>{formatDistance(distToNext)}</Text>
          )}
        </View>
      </View>

      {/* Next step preview */}
      {nextStep && (
        <View style={styles.nextStep}>
          <Text style={styles.nextStepLabel}>Then: </Text>
          <Text style={styles.nextStepText} numberOfLines={1}>
            {MANEUVER_ICONS[nextStep.maneuver]} {nextStep.instruction}
          </Text>
        </View>
      )}

      {/* Bottom HUD */}
      <View style={styles.hud}>
        <View style={styles.hudStat}>
          <Text style={styles.hudVal}>{formatDistance(remainingDist)}</Text>
          <Text style={styles.hudLbl}>Remaining</Text>
        </View>
        <View style={styles.hudDivider} />
        <View style={styles.hudStat}>
          <Text style={styles.hudVal}>{formatDuration(remainingTime)}</Text>
          <Text style={styles.hudLbl}>ETA</Text>
        </View>
        <View style={styles.hudDivider} />
        <View style={styles.hudStat}>
          <Text style={styles.hudVal}>
            {stepIndex + 1}/{navRoute.steps.length}
          </Text>
          <Text style={styles.hudLbl}>Step</Text>
        </View>
        <TouchableOpacity style={styles.stopBtn} onPress={handleStop}>
          <Text style={styles.stopBtnText}>✕ Stop</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },

  banner: {
    position: 'absolute',
    top: 48,
    left: Spacing.md,
    right: Spacing.md,
    backgroundColor: Colors.blueDeep,
    borderRadius: Radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  bannerManeuver: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerManeuverIcon: { fontSize: 26, color: Colors.white },
  bannerText: { flex: 1 },
  bannerInstruction: { color: Colors.white, fontSize: 16, fontWeight: Fonts.semibold, lineHeight: 22 },
  bannerDist: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 3 },

  nextStep: {
    position: 'absolute',
    top: 130,
    left: Spacing.lg,
    right: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  nextStepLabel: { color: Colors.text3, fontSize: 12 },
  nextStepText: { color: Colors.text1, fontSize: 12, flex: 1 },

  hud: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.bg2,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 0.5,
    borderTopColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
    paddingBottom: 32,
    gap: Spacing.sm,
  },
  hudStat: { flex: 1, alignItems: 'center' },
  hudVal: { color: Colors.text1, fontSize: 18, fontWeight: Fonts.bold },
  hudLbl: { color: Colors.text3, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  hudDivider: { width: 0.5, height: 32, backgroundColor: Colors.border },
  stopBtn: {
    backgroundColor: 'rgba(255,90,90,0.15)',
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.red,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    marginLeft: Spacing.xs,
  },
  stopBtnText: { color: Colors.red, fontWeight: Fonts.medium, fontSize: 13 },
});
