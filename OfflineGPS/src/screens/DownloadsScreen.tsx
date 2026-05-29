import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Alert, StatusBar, ActivityIndicator,
} from 'react-native';
import { useAppStore } from '../store';
import { OfflineRegion } from '../types';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';

// Preset regions available for download
const PRESET_REGIONS: Omit<OfflineRegion, 'downloaded' | 'downloadProgress'>[] = [
  { id: 'us-nyc',    name: 'New York City',      bounds: { north:40.92, south:40.49, east:-73.70, west:-74.26 }, minZoom:10, maxZoom:16, sizeMb:340 },
  { id: 'us-la',     name: 'Los Angeles',         bounds: { north:34.34, south:33.70, east:-117.64, west:-118.67 }, minZoom:10, maxZoom:16, sizeMb:280 },
  { id: 'us-chi',    name: 'Chicago',             bounds: { north:42.02, south:41.64, east:-87.52, west:-87.94 }, minZoom:10, maxZoom:16, sizeMb:195 },
  { id: 'uk-lon',    name: 'London, UK',          bounds: { north:51.67, south:51.28, east:0.33,  west:-0.56 }, minZoom:10, maxZoom:16, sizeMb:420 },
  { id: 'fr-par',    name: 'Paris, France',       bounds: { north:48.90, south:48.80, east:2.45,  west:2.22 },  minZoom:10, maxZoom:16, sizeMb:310 },
  { id: 'jp-tky',    name: 'Tokyo, Japan',        bounds: { north:35.82, south:35.52, east:139.95, west:139.56 }, minZoom:10, maxZoom:16, sizeMb:510 },
  { id: 'de-ber',    name: 'Berlin, Germany',     bounds: { north:52.68, south:52.33, east:13.76, west:13.09 }, minZoom:10, maxZoom:16, sizeMb:230 },
  { id: 'au-syd',    name: 'Sydney, Australia',   bounds: { north:-33.57, south:-34.19, east:151.34, west:150.52 }, minZoom:10, maxZoom:16, sizeMb:265 },
];

export default function DownloadsScreen() {
  const offlineRegions      = useAppStore(s => s.offlineRegions);
  const addOfflineRegion    = useAppStore(s => s.addOfflineRegion);
  const updateProgress      = useAppStore(s => s.updateRegionProgress);
  const markDownloaded      = useAppStore(s => s.markRegionDownloaded);
  const removeOfflineRegion = useAppStore(s => s.removeOfflineRegion);

  const [downloading, setDownloading] = useState<Set<string>>(new Set());

  const getRegionState = (id: string) =>
    offlineRegions.find(r => r.id === id);

  const handleDownload = (preset: typeof PRESET_REGIONS[0]) => {
    if (downloading.has(preset.id)) return;

    // Add to store if not already there
    if (!getRegionState(preset.id)) {
      addOfflineRegion({ ...preset, downloaded: false, downloadProgress: 0 });
    }

    setDownloading(prev => new Set([...prev, preset.id]));

    // Simulate chunked download progress
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 8 + 2;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        markDownloaded(preset.id);
        setDownloading(prev => { const n = new Set(prev); n.delete(preset.id); return n; });
      } else {
        updateProgress(preset.id, Math.round(progress));
      }
    }, 250);
  };

  const handleDelete = (region: OfflineRegion) => {
    Alert.alert(
      `Delete "${region.name}"?`,
      `This will free up ~${region.sizeMb} MB of storage.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeOfflineRegion(region.id) },
      ],
    );
  };

  const totalDownloaded = offlineRegions
    .filter(r => r.downloaded)
    .reduce((acc, r) => acc + r.sizeMb, 0);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg1} />
      <View style={styles.header}>
        <Text style={styles.title}>Offline Maps</Text>
        {totalDownloaded > 0 && (
          <Text style={styles.storageText}>{(totalDownloaded / 1024).toFixed(1)} GB used</Text>
        )}
      </View>

      {/* Downloaded regions */}
      {offlineRegions.filter(r => r.downloaded).length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Downloaded</Text>
          {offlineRegions.filter(r => r.downloaded).map(region => (
            <View key={region.id} style={styles.card}>
              <View style={styles.cardIcon}>
                <Text style={{ fontSize: 22 }}>🗺</Text>
              </View>
              <View style={styles.cardText}>
                <Text style={styles.cardName}>{region.name}</Text>
                <Text style={styles.cardMeta}>{region.sizeMb} MB · Downloaded</Text>
              </View>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(region)}>
                <Text style={styles.deleteBtnText}>🗑</Text>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}

      {/* In-progress downloads */}
      {offlineRegions.filter(r => !r.downloaded).map(region => (
        <View key={region.id} style={styles.card}>
          <View style={styles.cardIcon}>
            <ActivityIndicator size="small" color={Colors.blue} />
          </View>
          <View style={styles.cardText}>
            <Text style={styles.cardName}>{region.name}</Text>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${region.downloadProgress}%` }]} />
            </View>
            <Text style={styles.cardMeta}>{Math.round(region.downloadProgress)}% · {region.sizeMb} MB</Text>
          </View>
        </View>
      ))}

      {/* Available regions */}
      <Text style={styles.sectionTitle}>Available to download</Text>
      <FlatList
        data={PRESET_REGIONS}
        keyExtractor={item => item.id}
        contentContainerStyle={{ paddingBottom: 40 }}
        renderItem={({ item }) => {
          const state = getRegionState(item.id);
          const isDone = state?.downloaded;
          const isActive = downloading.has(item.id);

          if (isDone) return null; // already shown above

          return (
            <View style={styles.card}>
              <View style={styles.cardIcon}>
                <Text style={{ fontSize: 22 }}>📥</Text>
              </View>
              <View style={styles.cardText}>
                <Text style={styles.cardName}>{item.name}</Text>
                <Text style={styles.cardMeta}>{item.sizeMb} MB</Text>
                {isActive && state && (
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${state.downloadProgress}%` }]} />
                  </View>
                )}
              </View>
              <TouchableOpacity
                style={[styles.dlBtn, isActive && styles.dlBtnActive]}
                onPress={() => handleDownload(item)}
                disabled={isActive}>
                {isActive
                  ? <ActivityIndicator size="small" color={Colors.blue} />
                  : <Text style={styles.dlBtnText}>⬇ Get</Text>}
              </TouchableOpacity>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.bg2,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  title: { fontSize: 22, fontWeight: Fonts.bold, color: Colors.text1 },
  storageText: { color: Colors.text3, fontSize: 12 },

  sectionTitle: {
    color: Colors.text3, fontSize: 11, fontWeight: Fonts.semibold,
    letterSpacing: 0.8, textTransform: 'uppercase',
    paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, paddingBottom: Spacing.sm,
  },

  card: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: Spacing.lg, marginBottom: Spacing.sm,
    backgroundColor: Colors.bg2, borderRadius: Radius.lg,
    borderWidth: 0.5, borderColor: Colors.border,
    padding: Spacing.md, gap: Spacing.md,
  },
  cardIcon: {
    width: 44, height: 44, borderRadius: Radius.md,
    backgroundColor: Colors.bg3, alignItems: 'center', justifyContent: 'center',
  },
  cardText: { flex: 1 },
  cardName: { color: Colors.text1, fontWeight: Fonts.medium, fontSize: 14 },
  cardMeta: { color: Colors.text3, fontSize: 12, marginTop: 2 },

  progressBar: {
    height: 3, backgroundColor: Colors.bg4, borderRadius: 2,
    marginTop: 6, overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: Colors.blue, borderRadius: 2 },

  dlBtn: {
    borderWidth: 0.5, borderColor: Colors.blue, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 6,
    backgroundColor: Colors.blueAlpha, minWidth: 70, alignItems: 'center',
  },
  dlBtnActive: { borderColor: Colors.border, backgroundColor: Colors.bg3 },
  dlBtnText: { color: Colors.blue, fontSize: 12, fontWeight: Fonts.medium },

  deleteBtn: { padding: Spacing.sm },
  deleteBtnText: { fontSize: 18 },
});
