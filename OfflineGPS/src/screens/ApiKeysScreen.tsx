/**
 * ApiKeysScreen.tsx
 *
 * Lets the user enter and save their API keys on-device.
 * Keys are stored in AsyncStorage — no rebuild needed.
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  ScrollView, Alert, ActivityIndicator, Linking,
  KeyboardAvoidingView, Platform, StatusBar,
} from 'react-native';
import { ApiKeyName, getAllKeys, setKey, clearKey } from '../utils/apiKeys';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';

interface KeyField {
  id:           ApiKeyName;
  label:        string;
  placeholder:  string;
  helpUrl:      string;
  helpText:     string;
  isUrl:        boolean;    // true = it's a server URL, not a secret key
  required:     boolean;
  example:      string;
}

const FIELDS: KeyField[] = [
  {
    id:          'maptiler',
    label:       'MapTiler API Key',
    placeholder: 'e.g. aBcD1234eFgH5678...',
    helpUrl:     'https://cloud.maptiler.com/account/keys/',
    helpText:    'Free at maptiler.com — gives you a beautiful dark map. Without this the app uses a basic OpenStreetMap style.',
    isUrl:       false,
    required:    false,
    example:     'aBcD1234eFgH5678iJkL',
  },
  {
    id:          'osrm',
    label:       'OSRM Server URL',
    placeholder: 'http://router.project-osrm.org',
    helpUrl:     'https://github.com/Project-OSRM/osrm-backend',
    helpText:    'Used as a fallback when offline routing has no graph data. The default public server is rate-limited. For fast offline routing, run your own OSRM instance.',
    isUrl:       true,
    required:    false,
    example:     'http://192.168.1.100:5000',
  },
  {
    id:          'nominatim',
    label:       'Nominatim / Geocoding URL',
    placeholder: 'https://nominatim.openstreetmap.org',
    helpUrl:     'https://nominatim.org/release-docs/latest/admin/Installation/',
    helpText:    'Used for address search. The public server has a usage policy (max 1 req/sec). For offline use, run your own Nominatim instance on your local network.',
    isUrl:       true,
    required:    false,
    example:     'http://192.168.1.100:8080',
  },
];

export default function ApiKeysScreen({ navigation }: any) {
  const [values, setValues]   = useState<Record<ApiKeyName, string>>({ maptiler: '', osrm: '', nominatim: '' });
  const [saved,  setSaved]    = useState<Record<ApiKeyName, boolean>>({ maptiler: false, osrm: false, nominatim: false });
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState<Record<ApiKeyName, boolean>>({ maptiler: false, osrm: true, nominatim: true });

  useEffect(() => {
    getAllKeys().then(keys => {
      setValues(keys);
      setLoading(false);
    });
  }, []);

  const handleSave = useCallback(async (id: ApiKeyName) => {
    const val = values[id].trim();
    await setKey(id, val);
    setSaved(prev => ({ ...prev, [id]: true }));
    setTimeout(() => setSaved(prev => ({ ...prev, [id]: false })), 2000);
  }, [values]);

  const handleClear = useCallback((id: ApiKeyName) => {
    Alert.alert(
      'Clear key?',
      'This will reset to the default value.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearKey(id);
            const keys = await getAllKeys();
            setValues(keys);
          },
        },
      ],
    );
  }, []);

  const toggleVisible = (id: ApiKeyName) =>
    setVisible(prev => ({ ...prev, [id]: !prev[id] }));

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={Colors.blue} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg1} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.title}>API Keys & Servers</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">

        {/* Info banner */}
        <View style={styles.infoBanner}>
          <Text style={styles.infoIcon}>🔐</Text>
          <Text style={styles.infoText}>
            Keys are stored only on your device in secure local storage. They are never sent anywhere except the respective service.
          </Text>
        </View>

        {FIELDS.map(field => {
          const isSaved   = saved[field.id];
          const hasValue  = values[field.id].trim().length > 0;
          const isDefault = !hasValue;

          return (
            <View key={field.id} style={styles.card}>
              {/* Label row */}
              <View style={styles.labelRow}>
                <Text style={styles.label}>{field.label}</Text>
                {field.required
                  ? <View style={styles.requiredBadge}><Text style={styles.requiredText}>Required</Text></View>
                  : <View style={styles.optionalBadge}><Text style={styles.optionalText}>Optional</Text></View>
                }
              </View>

              {/* Help text */}
              <Text style={styles.helpText}>{field.helpText}</Text>

              {/* Example */}
              <Text style={styles.exampleText}>Example: {field.example}</Text>

              {/* Input */}
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={values[field.id]}
                  onChangeText={v => setValues(prev => ({ ...prev, [field.id]: v }))}
                  placeholder={field.placeholder}
                  placeholderTextColor={Colors.text3}
                  secureTextEntry={!field.isUrl && !visible[field.id]}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                />
                {/* Toggle visibility for secret keys */}
                {!field.isUrl && (
                  <TouchableOpacity
                    style={styles.eyeBtn}
                    onPress={() => toggleVisible(field.id)}>
                    <Text style={styles.eyeIcon}>{visible[field.id] ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Status badge */}
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: hasValue ? Colors.green : Colors.text3 }]} />
                <Text style={styles.statusText}>
                  {hasValue ? (isDefault ? 'Using default value' : 'Custom value set') : 'Using default'}
                </Text>
              </View>

              {/* Action buttons */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={() => Linking.openURL(field.helpUrl)}>
                  <Text style={styles.linkBtnText}>Get {field.isUrl ? 'setup guide' : 'a key'} ↗</Text>
                </TouchableOpacity>

                <View style={styles.actionRight}>
                  {hasValue && (
                    <TouchableOpacity
                      style={styles.clearBtn}
                      onPress={() => handleClear(field.id)}>
                      <Text style={styles.clearBtnText}>Reset</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.saveBtn, isSaved && styles.saveBtnDone]}
                    onPress={() => handleSave(field.id)}>
                    <Text style={styles.saveBtnText}>
                      {isSaved ? '✓ Saved' : 'Save'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}

        {/* Offline routing info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoCardTitle}>🗺  How offline routing works</Text>
          <Text style={styles.infoCardBody}>
            When you calculate a route, Alex Maps first tries to find a path using real OpenStreetMap road data stored on your device. This A* pathfinder respects one-way streets, crosswalks, pedestrian paths, access restrictions, and all your walking/driving settings.{'\n\n'}
            If map data for your area hasn't been downloaded yet, it fetches the road network (requires internet, then caches it). Once cached, routing works fully offline.{'\n\n'}
            The OSRM server is only used as a backup when the offline pathfinder has no data at all.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: Colors.bg1 },
  loadingContainer: { flex: 1, backgroundColor: Colors.bg1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.bg2,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  backBtn:  { padding: 4 },
  backIcon: { fontSize: 28, color: Colors.blue, lineHeight: 32 },
  title:    { fontSize: 18, fontWeight: Fonts.bold, color: Colors.text1 },

  scroll: { padding: Spacing.lg, gap: Spacing.md },

  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.blueAlpha,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.blue,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  infoIcon: { fontSize: 18 },
  infoText: { flex: 1, color: Colors.text2, fontSize: 13, lineHeight: 20 },

  card: {
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },

  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label:    { color: Colors.text1, fontWeight: Fonts.semibold, fontSize: 15 },

  requiredBadge: { backgroundColor: 'rgba(255,90,90,0.15)', borderRadius: Radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  requiredText:  { color: Colors.red, fontSize: 11, fontWeight: Fonts.medium },
  optionalBadge: { backgroundColor: Colors.bg3, borderRadius: Radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  optionalText:  { color: Colors.text3, fontSize: 11 },

  helpText:    { color: Colors.text2, fontSize: 13, lineHeight: 19 },
  exampleText: { color: Colors.text3, fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bg1,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    borderColor: Colors.borderLight,
    paddingHorizontal: Spacing.md,
    height: 48,
  },
  input:   { flex: 1, color: Colors.text1, fontSize: 14, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  eyeBtn:  { padding: Spacing.xs },
  eyeIcon: { fontSize: 18 },

  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText:{ color: Colors.text3, fontSize: 11 },

  actionRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  actionRight:{ flexDirection: 'row', gap: Spacing.sm },

  linkBtn:     { },
  linkBtnText: { color: Colors.blue, fontSize: 13, fontWeight: Fonts.medium },

  clearBtn:     { borderWidth: 0.5, borderColor: Colors.border, borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 6 },
  clearBtnText: { color: Colors.text2, fontSize: 13 },

  saveBtn:      { backgroundColor: Colors.blueDeep, borderRadius: Radius.md, paddingHorizontal: 16, paddingVertical: 6 },
  saveBtnDone:  { backgroundColor: Colors.green },
  saveBtnText:  { color: Colors.white, fontWeight: Fonts.semibold, fontSize: 13 },

  infoCard: {
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  infoCardTitle: { color: Colors.text1, fontWeight: Fonts.semibold, fontSize: 14 },
  infoCardBody:  { color: Colors.text2, fontSize: 13, lineHeight: 20 },
});
