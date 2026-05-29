import React from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RootStackParamList, BottomTabParamList } from './types';
import { Colors } from './utils/theme';

import MapScreen          from './screens/MapScreen';
import SearchScreen       from './screens/SearchScreen';
import FavoritesScreen    from './screens/FavoritesScreen';
import SettingsScreen     from './screens/SettingsScreen';
import NavigationScreen   from './screens/NavigationScreen';
import EditFavoriteScreen from './screens/EditFavoriteScreen';
import DownloadsScreen    from './screens/DownloadsScreen';
import ApiKeysScreen      from './screens/ApiKeysScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab   = createBottomTabNavigator<BottomTabParamList>();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.bg2,
          borderTopColor: Colors.border,
          borderTopWidth: 0.5,
          height: 64,
          paddingBottom: 8,
        },
        tabBarActiveTintColor:   Colors.blue,
        tabBarInactiveTintColor: Colors.text3,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '500' },
      }}>
      <Tab.Screen
        name="MapTab"
        component={MapScreen}
        initialParams={{}}
        options={{ tabBarLabel: '🗺  Map' }}
      />
      <Tab.Screen
        name="FavoritesTab"
        component={FavoritesScreen}
        options={{ tabBarLabel: '⭐  Favourites' }}
      />
      <Tab.Screen
        name="DownloadsTab"
        component={DownloadsScreen}
        options={{ tabBarLabel: '⬇  Downloads' }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{ tabBarLabel: '⚙  Settings' }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg0} translucent={false} />
      <NavigationContainer
        theme={{
          dark: true,
          colors: {
            primary:      Colors.blue,
            background:   Colors.bg1,
            card:         Colors.bg2,
            text:         Colors.text1,
            border:       Colors.border,
            notification: Colors.blue,
          },
        }}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: Colors.bg1 },
          }}>
          <Stack.Screen name="Main"         component={MainTabs} />
          <Stack.Screen name="Map"          component={MapScreen} />
          <Stack.Screen name="Search"       component={SearchScreen}
            options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="Navigation"   component={NavigationScreen}
            options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="EditFavorite" component={EditFavoriteScreen}
            options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="ApiKeys"      component={ApiKeysScreen}
            options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="Settings"     component={SettingsScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
