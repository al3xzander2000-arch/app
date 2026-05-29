import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { useAppStore } from '../store';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'EditFavorite'>;

const ICONS = ['⭐', '🏠', '💼', '🛒', '🏋️', '🏥', '🏫', '🍕', '☕', '🌳', '💊', '✈️', '⛪', '🎮', '🏖', '👨‍👩‍👧', '🎵', '🐾', '🏦', '🍺'];

const QUICK_LABELS = ['Home', 'Work', 'School', 'Gym', 'Supermarket', "Mum's", "Dad's", 'Hospital', 'Park', 'Restaurant'];

export default function EditFavoriteScreen({ navigation, route }: Props) {
  const { favorite } = route.params;
  const updateFavorite = useAppStore(s => s.updateFavorite);
  const addFavorite    = useAppStore(s => s.addFavorite);

  const isNew = !favorite.id;

  const [label, setLabel] = useState(favorite.favoriteLabel ?? favorite.name ?? '');
  const [selectedIcon, setSelectedIcon] = useState(
    ICONS.includes(favorite.name?.[0]) ? favorite.name[0] : '⭐',
  );

  const handleSave = () => {
    if (!label.trim()) {
      Alert.alert('Name required', 'Please enter a name for this favourite.');
      return;
    }
    if (isNew) {
      addFavorite({
        name: `${selectedIcon} ${label.trim()}`,
        address: favorite.address,
        coordinates: favorite.coordinates,
        isFavorite: true,
        favoriteLabel: label.trim(),
      });
    } else {
      updateFavorite(favorite.id, {
        favoriteLabel: label.trim(),
        name: `${selectedIcon} ${label.trim()}`,
      });
    }
    navigation.goBack();
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg1} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isNew ? 'Add Favourite' : 'Edit Favourite'}</Text>
        <TouchableOpacity onPress={handleSave}>
          <Text style={styles.saveText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: Spacing.lg }}>

        {/* Address preview */}
        <View style={styles.addressCard}>
          <Text style={styles.addressLabel}>📌  Location</Text>
          <Text style={styles.addressText} numberOfLines={2}>{favorite.address}</Text>
        </View>

        {/* Custom name */}
        <Text style={styles.sectionTitle}>Name</Text>
        <View style={styles.inputWrap}>
          <Text style={styles.inputPrefix}>{selectedIcon}</Text>
          <TextInput
            style={styles.input}
            value={label}
            onChangeText={setLabel}
            placeholder="e.g. Home, Work, Mum's place…"
            placeholderTextColor={Colors.text3}
            maxLength={40}
            returnKeyType="done"
            autoFocus
          />
          {label.length > 0 && (
            <TouchableOpacity onPress={() => setLabel('')}>
              <Text style={styles.clearText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quick label suggestions */}
        <Text style={styles.sectionTitle}>Quick labels</Text>
        <View style={styles.quickRow}>
          {QUICK_LABELS.map(q => (
            <TouchableOpacity
              key={q}
              style={[styles.quickChip, label === q && styles.quickChipActive]}
              onPress={() => setLabel(q)}>
              <Text style={[styles.quickChipText, label === q && styles.quickChipTextActive]}>
                {q}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Icon picker */}
        <Text style={styles.sectionTitle}>Icon</Text>
        <View style={styles.iconGrid}>
          {ICONS.map(icon => (
            <TouchableOpacity
              key={icon}
              style={[styles.iconCell, selectedIcon === icon && styles.iconCellActive]}
              onPress={() => setSelectedIcon(icon)}>
              <Text style={styles.iconEmoji}>{icon}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Preview */}
        <Text style={styles.sectionTitle}>Preview</Text>
        <View style={styles.preview}>
          <View style={styles.previewIcon}>
            <Text style={{ fontSize: 26 }}>{selectedIcon}</Text>
          </View>
          <View>
            <Text style={styles.previewLabel}>{label || 'My Favourite'}</Text>
            <Text style={styles.previewAddr} numberOfLines={1}>{favorite.address}</Text>
          </View>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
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
  headerTitle: { color: Colors.text1, fontWeight: Fonts.semibold, fontSize: 16 },
  cancelText: { color: Colors.text2, fontSize: 15 },
  saveText: { color: Colors.blue, fontSize: 15, fontWeight: Fonts.semibold },

  addressCard: {
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  addressLabel: { color: Colors.text3, fontSize: 11, marginBottom: 4 },
  addressText: { color: Colors.text1, fontSize: 13 },

  sectionTitle: {
    color: Colors.text3,
    fontSize: 11,
    fontWeight: Fonts.semibold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    height: 52,
    gap: Spacing.sm,
  },
  inputPrefix: { fontSize: 22 },
  input: { flex: 1, color: Colors.text1, fontSize: 16 },
  clearText: { color: Colors.text3, fontSize: 16, padding: 4 },

  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  quickChip: {
    borderWidth: 0.5,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    backgroundColor: Colors.bg2,
  },
  quickChipActive: {
    borderColor: Colors.blue,
    backgroundColor: Colors.blueAlpha,
  },
  quickChipText: { color: Colors.text2, fontSize: 13 },
  quickChipTextActive: { color: Colors.blue, fontWeight: Fonts.medium },

  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  iconCell: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: Colors.bg2,
    borderWidth: 0.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCellActive: {
    borderColor: Colors.yellow,
    backgroundColor: 'rgba(246,201,14,0.12)',
  },
  iconEmoji: { fontSize: 26 },

  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.xxl,
  },
  previewIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(246,201,14,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewLabel: { color: Colors.text1, fontWeight: Fonts.semibold, fontSize: 15 },
  previewAddr: { color: Colors.text2, fontSize: 12, marginTop: 2, maxWidth: 220 },
});
