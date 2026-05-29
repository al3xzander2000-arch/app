import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Keyboard,
  StatusBar,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList, SearchResult } from '../types';
import { useAppStore } from '../store';
import { searchAddress, haversineDistance, formatDistance } from '../utils/geocoding';
import { Colors, Fonts, Radius, Spacing } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Search'>;

export default function SearchScreen({ navigation, route }: Props) {
  const { mode } = route.params;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);

  const userLocation  = useAppStore(s => s.userLocation);
  const searchHistory = useAppStore(s => s.searchHistory);
  const favorites     = useAppStore(s => s.favorites);
  const addToHistory  = useAppStore(s => s.addToHistory);

  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-focus on mount
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(t);
  }, []);

  const doSearch = useCallback(
    async (text: string) => {
      if (text.trim().length < 2) {
        setResults([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await searchAddress(text, userLocation ?? undefined);
        // Attach distances if we have user location
        const withDist = res.map(r => ({
          ...r,
          distance: userLocation
            ? haversineDistance(userLocation, r.coordinates)
            : undefined,
        }));
        setResults(withDist);
      } catch {
        setError('Search failed — check your connection');
      } finally {
        setLoading(false);
      }
    },
    [userLocation],
  );

  const handleChangeText = (text: string) => {
    setQuery(text);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => doSearch(text), 400);
  };

  const handleSelect = (result: SearchResult) => {
    Keyboard.dismiss();
    addToHistory(result);
    const point = {
      coordinates: result.coordinates,
      address: result.address,
      name: result.name,
    };
    navigation.navigate('Map', { destination: point });
  };

  const handleSelectFavorite = (fav: (typeof favorites)[0]) => {
    Keyboard.dismiss();
    const point = {
      coordinates: fav.coordinates,
      address: fav.address,
      name: fav.favoriteLabel ?? fav.name,
    };
    navigation.navigate('Map', { destination: point });
  };

  const displayList = query.trim().length >= 2 ? results : [];
  const showHistory = query.trim().length < 2 && searchHistory.length > 0;
  const showFavs    = query.trim().length < 2 && favorites.length > 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg1} />

      {/* Search bar */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
        <View style={styles.inputWrap}>
          <Text style={styles.inputIcon}>🔍</Text>
          <TextInput
            ref={inputRef}
            style={styles.input}
            value={query}
            onChangeText={handleChangeText}
            placeholder={mode === 'destination' ? 'Where to?' : 'Choose start point'}
            placeholderTextColor={Colors.text3}
            returnKeyType="search"
            onSubmitEditing={() => doSearch(query)}
            autoCorrect={false}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => { setQuery(''); setResults([]); }}>
              <Text style={styles.clearIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Use current location shortcut */}
      {query.length === 0 && (
        <TouchableOpacity
          style={styles.currentLocRow}
          onPress={() => {
            if (!userLocation) return;
            const point = {
              coordinates: userLocation,
              address: 'Current location',
              name: 'My location',
            };
            navigation.navigate('Map', { destination: point });
          }}>
          <View style={styles.currentLocIcon}>
            <Text style={{ fontSize: 16 }}>📍</Text>
          </View>
          <View>
            <Text style={styles.currentLocLabel}>Use current location</Text>
            {userLocation ? (
              <Text style={styles.currentLocSub}>
                {userLocation.latitude.toFixed(4)}, {userLocation.longitude.toFixed(4)}
              </Text>
            ) : (
              <Text style={styles.currentLocSub}>Locating…</Text>
            )}
          </View>
        </TouchableOpacity>
      )}

      {/* Loading */}
      {loading && (
        <View style={styles.loaderRow}>
          <ActivityIndicator size="small" color={Colors.blue} />
          <Text style={styles.loaderText}>Searching…</Text>
        </View>
      )}

      {/* Error */}
      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Search results */}
      {displayList.length > 0 && (
        <FlatList
          data={displayList}
          keyExtractor={item => item.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.resultRow} onPress={() => handleSelect(item)}>
              <View style={styles.resultIcon}>
                <Text>{item.type === 'poi' ? '🏛' : item.type === 'place' ? '🏙' : '📌'}</Text>
              </View>
              <View style={styles.resultText}>
                <Text style={styles.resultName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.resultAddr} numberOfLines={1}>{item.address}</Text>
              </View>
              {item.distance !== undefined && (
                <Text style={styles.resultDist}>{formatDistance(item.distance)}</Text>
              )}
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
        />
      )}

      {/* Favorites section */}
      {showFavs && (
        <View>
          <Text style={styles.sectionTitle}>Favourites</Text>
          {favorites.map(fav => (
            <TouchableOpacity
              key={fav.id}
              style={styles.resultRow}
              onPress={() => handleSelectFavorite(fav)}>
              <View style={[styles.resultIcon, styles.favIcon]}>
                <Text>⭐</Text>
              </View>
              <View style={styles.resultText}>
                <Text style={styles.resultName}>{fav.favoriteLabel ?? fav.name}</Text>
                <Text style={styles.resultAddr} numberOfLines={1}>{fav.address}</Text>
              </View>
              {fav.coordinates && userLocation && (
                <Text style={styles.resultDist}>
                  {formatDistance(haversineDistance(userLocation, fav.coordinates))}
                </Text>
              )}
            </TouchableOpacity>
          ))}
          <View style={styles.sep} />
        </View>
      )}

      {/* History section */}
      {showHistory && (
        <View>
          <Text style={styles.sectionTitle}>Recent</Text>
          {searchHistory.slice(0, 8).map(item => (
            <TouchableOpacity
              key={item.id}
              style={styles.resultRow}
              onPress={() => handleSelect(item)}>
              <View style={styles.resultIcon}>
                <Text>🕐</Text>
              </View>
              <View style={styles.resultText}>
                <Text style={styles.resultName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.resultAddr} numberOfLines={1}>{item.address}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    paddingTop: Spacing.lg,
    gap: Spacing.sm,
    backgroundColor: Colors.bg2,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  backBtn: { padding: 4 },
  backIcon: { fontSize: 28, color: Colors.blue, lineHeight: 32 },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bg1,
    borderRadius: Radius.pill,
    borderWidth: 0.5,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    height: 44,
    gap: Spacing.sm,
  },
  inputIcon: { fontSize: 15 },
  input: { flex: 1, color: Colors.text1, fontSize: 15 },
  clearIcon: { color: Colors.text3, fontSize: 16, padding: 2 },

  currentLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.border,
  },
  currentLocIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.blueAlpha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentLocLabel: { color: Colors.blue, fontWeight: Fonts.medium, fontSize: 14 },
  currentLocSub: { color: Colors.text3, fontSize: 12, marginTop: 2 },

  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.lg,
  },
  loaderText: { color: Colors.text2, fontSize: 13 },
  errorText: { color: Colors.red, fontSize: 13, padding: Spacing.lg },

  sectionTitle: {
    color: Colors.text3,
    fontSize: 11,
    fontWeight: Fonts.semibold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },

  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  resultIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.bg3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favIcon: { backgroundColor: 'rgba(246,201,14,0.12)' },
  resultText: { flex: 1 },
  resultName: { color: Colors.text1, fontSize: 14, fontWeight: Fonts.medium },
  resultAddr: { color: Colors.text2, fontSize: 12, marginTop: 2 },
  resultDist: { color: Colors.text3, fontSize: 12 },

  sep: { height: 0.5, backgroundColor: Colors.border, marginLeft: 66 },
});
