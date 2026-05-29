import React from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Switch, StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppStore } from '../store';
import { AppSettings, RootStackParamList } from '../types';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type SettingKey = keyof AppSettings;

interface ToggleRowProps {
  icon: string;
  label: string;
  sublabel?: string;
  value: boolean;
  onToggle: (v: boolean) => void;
  accentColor?: string;
}

function ToggleRow({ icon, label, sublabel, value, onToggle, accentColor = Colors.blue }: ToggleRowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowIcon}>{icon}</Text>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sublabel ? <Text style={styles.rowSub}>{sublabel}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: Colors.bg4, true: accentColor }}
        thumbColor={Colors.white}
        ios_backgroundColor={Colors.bg4}
      />
    </View>
  );
}

function NavRow({ icon, label, sublabel, onPress, valueLabel }: {
  icon: string; label: string; sublabel?: string;
  onPress: () => void; valueLabel?: string;
}) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <Text style={styles.rowIcon}>{icon}</Text>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sublabel ? <Text style={styles.rowSub}>{sublabel}</Text> : null}
      </View>
      <View style={styles.navRowRight}>
        {valueLabel ? <Text style={styles.navRowValue}>{valueLabel}</Text> : null}
        <Text style={styles.navChevron}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const navigation    = useNavigation<Nav>();
  const settings      = useAppStore(s => s.settings);
  const updateSetting = useAppStore(s => s.updateSetting);
  const resetSettings = useAppStore(s => s.resetSettings);

  const toggle = (key: SettingKey) =>
    updateSetting(key, !settings[key] as AppSettings[typeof key]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg1} />
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>

        {/* ── API Keys & Servers ── */}
        <Text style={styles.sectionTitle}>🔑  API keys & servers</Text>
        <View style={styles.card}>
          <NavRow
            icon="🗝"
            label="API Keys & Server URLs"
            sublabel="MapTiler map style, OSRM routing, Nominatim search"
            onPress={() => navigation.navigate('ApiKeys')}
            valueLabel="Edit"
          />
        </View>

        {/* ── Walking Safety ── */}
        <Text style={styles.sectionTitle}>🚶  Walking safety</Text>
        <View style={styles.card}>
          <ToggleRow
            icon="🛣"
            label="Avoid busy roads"
            sublabel="Route along quieter side streets and paths"
            value={settings.avoidBusyRoads}
            onToggle={() => toggle('avoidBusyRoads')}
            accentColor={Colors.green}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🚦"
            label="Cross only at crosswalks"
            sublabel="Never suggest crossing mid-road or jaywalking"
            value={settings.crossOnlyAtCrosswalks}
            onToggle={() => toggle('crossOnlyAtCrosswalks')}
            accentColor={Colors.green}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🌳"
            label="Prefer parks & footpaths"
            sublabel="Route through parks and pedestrian paths where possible"
            value={settings.preferParks}
            onToggle={() => toggle('preferParks')}
            accentColor={Colors.green}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🪜"
            label="Avoid stairs"
            sublabel="Use ramps or level paths instead of steps"
            value={settings.avoidStairs}
            onToggle={() => toggle('avoidStairs')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="♿"
            label="Wheelchair accessible"
            sublabel="Only use routes suitable for wheelchairs or pushchairs"
            value={settings.wheelchairAccessible}
            onToggle={() => toggle('wheelchairAccessible')}
          />
        </View>

        {/* ── Driving ── */}
        <Text style={styles.sectionTitle}>🚗  Driving</Text>
        <View style={styles.card}>
          <ToggleRow
            icon="🛤"
            label="Avoid highways / motorways"
            sublabel="Stay off motorways and dual carriageways"
            value={settings.avoidHighways}
            onToggle={() => toggle('avoidHighways')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="💷"
            label="Avoid toll roads"
            sublabel="Route around roads that charge a toll"
            value={settings.avoidTolls}
            onToggle={() => toggle('avoidTolls')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="⛴"
            label="Avoid ferries"
            sublabel="Don't use ferry crossings in routes"
            value={settings.avoidFerries}
            onToggle={() => toggle('avoidFerries')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🪨"
            label="Avoid unpaved roads"
            sublabel="Stick to tarmac and paved surfaces"
            value={settings.avoidUnpavedRoads}
            onToggle={() => toggle('avoidUnpavedRoads')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🌄"
            label="Prefer scenic routes"
            sublabel="Choose more picturesque roads when similar in time"
            value={settings.preferScenicRoutes}
            onToggle={() => toggle('preferScenicRoutes')}
          />
        </View>

        {/* ── Navigation ── */}
        <Text style={styles.sectionTitle}>🧭  Navigation</Text>
        <View style={styles.card}>
          <ToggleRow
            icon="🔊"
            label="Voice guidance"
            sublabel="Spoken turn-by-turn instructions"
            value={settings.voiceGuidance}
            onToggle={() => toggle('voiceGuidance')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="↩️"
            label="Auto re-route"
            sublabel="Automatically recalculate if you leave the route"
            value={settings.autoReroute}
            onToggle={() => toggle('autoReroute')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🚀"
            label="Show speed limit"
            sublabel="Display speed limit badge during driving routes"
            value={settings.showSpeedLimit}
            onToggle={() => toggle('showSpeedLimit')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🛣"
            label="Lane guidance"
            sublabel="Show which lane to be in at junctions"
            value={settings.showLaneGuidance}
            onToggle={() => toggle('showLaneGuidance')}
          />
        </View>

        {/* ── App ── */}
        <Text style={styles.sectionTitle}>📱  App</Text>
        <View style={styles.card}>
          <ToggleRow
            icon="📍"
            label="High accuracy GPS"
            sublabel="Uses more battery but gives better position"
            value={settings.gpsHighAccuracy}
            onToggle={() => toggle('gpsHighAccuracy')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="🌙"
            label="Night mode map"
            sublabel="Auto-switch to dark map style after sunset"
            value={settings.nightMode}
            onToggle={() => toggle('nightMode')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon="💡"
            label="Keep screen on"
            sublabel="Prevent screen from dimming during navigation"
            value={settings.keepScreenOn}
            onToggle={() => toggle('keepScreenOn')}
          />
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.rowIcon}>📏</Text>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Units</Text>
              <Text style={styles.rowSub}>Distance and speed units</Text>
            </View>
            <View style={styles.segmentControl}>
              {(['metric', 'imperial'] as const).map(u => (
                <TouchableOpacity
                  key={u}
                  style={[styles.segmentBtn, settings.units === u && styles.segmentBtnActive]}
                  onPress={() => updateSetting('units', u)}>
                  <Text style={[styles.segmentText, settings.units === u && styles.segmentTextActive]}>
                    {u === 'metric' ? 'km' : 'mi'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* ── Advanced ── */}
        <Text style={styles.sectionTitle}>⚙️  Advanced</Text>
        <View style={styles.card}>
          <NavRow
            icon="🔑"
            label="API Keys & Server URLs"
            sublabel="MapTiler key, OSRM server, Nominatim geocoder"
            onPress={() => navigation.navigate('ApiKeys')}
          />
          <View style={styles.divider} />
          <TouchableOpacity style={styles.dangerRow} onPress={resetSettings}>
            <Text style={styles.dangerText}>Reset all settings to defaults</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg1 },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.bg2,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  title: { fontSize: 22, fontWeight: Fonts.bold, color: Colors.text1 },

  sectionTitle: {
    color: Colors.text3,
    fontSize: 11, fontWeight: Fonts.semibold,
    letterSpacing: 0.8, textTransform: 'uppercase',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg, paddingBottom: Spacing.sm,
  },

  card: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    overflow: 'hidden',
  },

  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: 12,
    gap: Spacing.md, minHeight: 56,
  },
  rowIcon: { fontSize: 20, width: 28, textAlign: 'center' },
  rowText: { flex: 1 },
  rowLabel: { color: Colors.text1, fontSize: 14, fontWeight: Fonts.medium },
  rowSub:   { color: Colors.text3, fontSize: 12, marginTop: 2, lineHeight: 16 },

  navRowRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  navRowValue: { color: Colors.blue, fontSize: 13 },
  navChevron:  { color: Colors.text3, fontSize: 20, lineHeight: 24 },

  divider: { height: 0.5, backgroundColor: Colors.border, marginLeft: 56 },

  segmentControl: {
    flexDirection: 'row',
    backgroundColor: Colors.bg1,
    borderRadius: Radius.sm,
    borderWidth: 0.5, borderColor: Colors.border,
    overflow: 'hidden',
  },
  segmentBtn:       { paddingHorizontal: 12, paddingVertical: 6 },
  segmentBtnActive: { backgroundColor: Colors.blue },
  segmentText:      { color: Colors.text2, fontSize: 12, fontWeight: Fonts.medium },
  segmentTextActive:{ color: Colors.white },

  dangerRow: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, alignItems: 'center',
  },
  dangerText: { color: Colors.red, fontSize: 14, fontWeight: Fonts.medium },
});
