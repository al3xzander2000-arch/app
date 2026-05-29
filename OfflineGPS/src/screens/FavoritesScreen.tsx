import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  StatusBar,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { useAppStore } from '../store';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';
import { formatDistance, haversineDistance } from '../utils/geocoding';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

// Emoji options for favorite icons
const FAVORITE_ICONS = ['⭐', '🏠', '💼', '🛒', '🏋️', '🏥', '🏫', '🍕', '☕', '🌳', '💊', '✈️', '⛪', '🎮', '🏖', '👨‍👩‍👧'];

export default function FavoritesScreen({ navigation }: any) {
  const favorites     = useAppStore(s => s.favorites);
  const removeFavorite = useAppStore(s => s.removeFavorite);
  const userLocation  = useAppStore(s => s.userLocation);

  const handleDelete = (id: string, label: string) => {
    Alert.alert(
      `Remove "${label}"?`,
      'This favourite will be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeFavorite(id),
        },
      ],
    );
  };

  const handleNavigateTo = (fav: (typeof favorites)[0]) => {
    navigation.navigate('Map', {
      destination: {
        coordinates: fav.coordinates,
        address: fav.address,
        name: fav.favoriteLabel ?? fav.name,
      },
    });
  };

  const empty = favorites.length === 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg1} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Favourites</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('Search', { mode: 'favorite' })}>
          <Text style={styles.addBtnText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {empty ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>⭐</Text>
          <Text style={styles.emptyTitle}>No favourites yet</Text>
          <Text style={styles.emptyBody}>
            Save your home, work, or any frequently visited place for quick access.
          </Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => navigation.navigate('Search', { mode: 'favorite' })}>
            <Text style={styles.emptyBtnText}>Add a favourite</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={item => item.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          renderItem={({ item }) => {
            const dist = userLocation
              ? formatDistance(haversineDistance(userLocation, item.coordinates))
              : null;

            return (
              <View style={styles.card}>
                <TouchableOpacity
                  style={styles.cardMain}
                  onPress={() => handleNavigateTo(item)}
                  onLongPress={() =>
                    navigation.navigate('EditFavorite', { favorite: item })
                  }>
                  <View style={styles.iconCircle}>
                    <Text style={styles.iconEmoji}>{item.name?.startsWith('🏠') ? '🏠' : '⭐'}</Text>
                  </View>
                  <View style={styles.cardText}>
                    <Text style={styles.cardLabel}>
                      {item.favoriteLabel ?? item.name}
                    </Text>
                    <Text style={styles.cardAddr} numberOfLines={1}>
                      {item.address}
                    </Text>
                    {dist && <Text style={styles.cardDist}>{dist} away</Text>}
                  </View>
                </TouchableOpacity>

                {/* Actions */}
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() =>
                      navigation.navigate('EditFavorite', { favorite: item })
                    }>
                    <Text style={styles.actionBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <View style={styles.actionDivider} />
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => handleNavigateTo(item)}>
                    <Text style={[styles.actionBtnText, { color: Colors.blue }]}>
                      Go ▶
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.actionDivider} />
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() =>
                      handleDelete(item.id, item.favoriteLabel ?? item.name)
                    }>
                    <Text style={[styles.actionBtnText, { color: Colors.red }]}>
                      Delete
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
          ListHeaderComponent={() => (
            <Text style={styles.hint}>Long-press a card to edit · Tap to navigate</Text>
          )}
        />
      )}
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
  addBtn: {
    backgroundColor: Colors.blueAlpha,
    borderRadius: Radius.pill,
    borderWidth: 0.5,
    borderColor: Colors.blue,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  addBtnText: { color: Colors.blue, fontWeight: Fonts.medium, fontSize: 14 },

  hint: {
    color: Colors.text3,
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: Spacing.md,
  },

  card: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.bg2,
    borderRadius: Radius.lg,
    borderWidth: 0.5,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(246,201,14,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: { fontSize: 22 },
  cardText: { flex: 1 },
  cardLabel: { color: Colors.text1, fontWeight: Fonts.semibold, fontSize: 15 },
  cardAddr: { color: Colors.text2, fontSize: 12, marginTop: 2 },
  cardDist: { color: Colors.text3, fontSize: 11, marginTop: 3 },

  cardActions: {
    flexDirection: 'row',
    borderTopWidth: 0.5,
    borderTopColor: Colors.border,
  },
  actionBtn: { flex: 1, alignItems: 'center', paddingVertical: Spacing.sm },
  actionBtnText: { color: Colors.text2, fontSize: 13, fontWeight: Fonts.medium },
  actionDivider: { width: 0.5, backgroundColor: Colors.border },

  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxl,
  },
  emptyIcon: { fontSize: 56, marginBottom: Spacing.lg },
  emptyTitle: {
    color: Colors.text1,
    fontSize: 20,
    fontWeight: Fonts.bold,
    marginBottom: Spacing.sm,
  },
  emptyBody: {
    color: Colors.text2,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  emptyBtn: {
    backgroundColor: Colors.blueDeep,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  emptyBtnText: { color: Colors.white, fontWeight: Fonts.semibold, fontSize: 15 },
});
