import { useEffect, useRef, useCallback } from 'react';
import Geolocation, {
  GeoPosition,
  GeoError,
} from 'react-native-geolocation-service';
import { Platform, PermissionsAndroid, Alert } from 'react-native';
import { useAppStore } from '../store';

export function useLocation() {
  const watchId = useRef<number | null>(null);
  const setUserLocation = useAppStore(s => s.setUserLocation);
  const setLocationError = useAppStore(s => s.setLocationError);
  const highAccuracy = useAppStore(s => s.settings.gpsHighAccuracy);
  const userLocation = useAppStore(s => s.userLocation);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'ios') {
      const auth = await Geolocation.requestAuthorization('whenInUse');
      return auth === 'granted';
    }

    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Offline GPS needs your location',
        message:
          'This app uses your GPS to show your position on the map and calculate routes.',
        buttonNeutral: 'Ask Later',
        buttonNegative: 'Deny',
        buttonPositive: 'Allow',
      },
    );
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
      Alert.alert(
        'Location Permission Denied',
        'Please enable location access in Settings to use navigation.',
        [{ text: 'OK' }],
      );
      return false;
    }
    return true;
  }, []);

  const startWatching = useCallback(async () => {
    const hasPermission = await requestPermission();
    if (!hasPermission) {
      setLocationError('Location permission denied');
      return;
    }

    // Get an immediate fix first
    Geolocation.getCurrentPosition(
      (pos: GeoPosition) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err: GeoError) => setLocationError(err.message),
      {
        enableHighAccuracy: highAccuracy,
        timeout: 15000,
        maximumAge: 5000,
      },
    );

    // Then watch for continuous updates
    watchId.current = Geolocation.watchPosition(
      (pos: GeoPosition) => {
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err: GeoError) => setLocationError(err.message),
      {
        enableHighAccuracy: highAccuracy,
        distanceFilter: 5,       // update every 5 metres
        interval: 3000,           // Android: poll every 3s
        fastestInterval: 1000,    // Android: no faster than 1s
        forceRequestLocation: true,
        showLocationDialog: true,
      },
    );
  }, [highAccuracy, requestPermission, setLocationError, setUserLocation]);

  const stopWatching = useCallback(() => {
    if (watchId.current !== null) {
      Geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  }, []);

  useEffect(() => {
    startWatching();
    return () => stopWatching();
  }, [startWatching, stopWatching]);

  return { userLocation, startWatching, stopWatching };
}
