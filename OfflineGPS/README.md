# Alex Maps — Offline GPS for Android

A fully offline-capable GPS navigation app built with React Native and MapLibre.  
Routes are calculated on-device using a real A* pathfinder on OpenStreetMap road data.

---

## Features

| Feature | Details |
|---|---|
| 📍 Live GPS | Real hardware GPS, background service keeps tracking when screen off |
| 🔴 Offline A* routing | On-device pathfinder — one-way streets, crosswalks, access tags, turn costs |
| 🔵 OSRM fallback | Falls back to OSRM HTTP API when offline graph isn't cached yet |
| 🔍 Address search | Nominatim (OpenStreetMap) geocoding with history and favourites |
| ⭐ Favourites | Save any address with a custom name and icon (Home, Work, Gym…) |
| ⬇ Offline maps | Download map tile regions for use without internet |
| 🚶 Walking safety | Avoid busy roads, crosswalk-only crossings, no stairs, wheelchair mode |
| 🚗 Driving rules | Avoid motorways, tolls, ferries, unpaved roads |
| 🔑 In-app API keys | Edit MapTiler key, OSRM URL, Nominatim URL directly on the phone |
| 🔊 Voice guidance | TTS turn-by-turn instructions, vibration alerts |
| 🌙 Dark theme | Matches the Alex Maps icon throughout |

---

## Route line colours

- 🔴 **Red line** — offline A* route calculated entirely on-device from OSM data
- 🔵 **Blue line** — OSRM online fallback (used only when offline graph not yet cached)

---

## Project structure

```
OfflineGPS/
├── android/
│   └── app/src/main/
│       ├── java/com/alexmaps/
│       │   ├── MainActivity.java          Main RN activity
│       │   ├── MainApplication.java       RN app class
│       │   ├── SplashActivity.java        Zero-flash splash with your icon
│       │   └── NavigationService.java     Foreground service — GPS alive when screen off
│       ├── res/
│       │   ├── mipmap-*/                  Launcher icons — all 5 densities
│       │   ├── mipmap-anydpi-v26/         Adaptive icon (Android 8+)
│       │   ├── drawable/                  Splash screen, notification icon
│       │   └── values/                    Colors, strings, styles
│       ├── AndroidManifest.xml
│       ├── build.gradle
│       └── proguard-rules.pro
├── src/
│   ├── App.tsx                            Navigation root, tab bar
│   ├── screens/
│   │   ├── MapScreen.tsx                  Map + search bar + red/blue route line
│   │   ├── SearchScreen.tsx               Address search, history, favourites
│   │   ├── FavoritesScreen.tsx            Manage saved places
│   │   ├── EditFavoriteScreen.tsx         Name + icon picker for favourites
│   │   ├── NavigationScreen.tsx           Turn-by-turn with voice
│   │   ├── DownloadsScreen.tsx            Download offline map regions
│   │   ├── SettingsScreen.tsx             All routing + app settings
│   │   └── ApiKeysScreen.tsx              Edit API keys on-phone, no rebuild needed
│   ├── store/index.ts                     Zustand state — persisted via AsyncStorage
│   ├── hooks/useLocation.ts               GPS hook with Android permission handling
│   └── utils/
│       ├── apiKeys.ts                     Persistent key store (AsyncStorage)
│       ├── offlinePathfinder.ts           A* on OSM graph — full traffic law support
│       ├── routing.ts                     Offline-first router with OSRM fallback
│       ├── geocoding.ts                   Nominatim search + reverse geocode
│       └── theme.ts                       Colours, spacing, typography
├── package.json
├── tsconfig.json
└── .gitignore
```

---

## Quick start

### 1 — Prerequisites

| Tool | Where to get it |
|---|---|
| Node.js 18+ | nodejs.org |
| Android Studio (for SDK) | developer.android.com/studio |
| Java JDK 17 | Android Studio installs this |
| USB cable + Android phone | USB debugging enabled in Developer Options |

### 2 — Install dependencies

```bash
cd OfflineGPS
npm install
```

### 3 — Set your Android SDK path

Copy `android/local.properties.template` → `android/local.properties` and set the SDK path:

```
sdk.dir=/home/YOUR_USERNAME/Android/Sdk
```

### 4 — Run on your phone

```bash
# Terminal 1 — start Metro bundler
npm start

# Terminal 2 — build and install
npm run android
```

The app installs directly to your connected phone. No app store needed.

### 5 — Set your API keys (on-phone, no rebuild)

Open the app → **Settings** → **API Keys & Server URLs**:

| Key | Where to get it | Required? |
|---|---|---|
| **MapTiler API Key** | Free at [maptiler.com](https://cloud.maptiler.com/account/keys/) | Optional — without it the map uses basic OSM tiles |
| **OSRM Server URL** | Default public server works; or [self-host](https://github.com/Project-OSRM/osrm-backend) | Optional |
| **Nominatim URL** | Default public server works; or [self-host](https://nominatim.org/release-docs/latest/admin/Installation/) | Optional |

---

## Build a release APK

```bash
# 1. Generate a signing keystore (one-time only)
keytool -genkey -v \
  -keystore android/app/alex-maps-release.keystore \
  -alias alex-maps \
  -keyalg RSA -keysize 2048 -validity 10000

# 2. Add to android/gradle.properties (never commit this file)
ALEX_MAPS_UPLOAD_STORE_FILE=alex-maps-release.keystore
ALEX_MAPS_UPLOAD_STORE_PASSWORD=your_store_password
ALEX_MAPS_UPLOAD_KEY_ALIAS=alex-maps
ALEX_MAPS_UPLOAD_KEY_PASSWORD=your_key_password

# 3. Build
cd android && ./gradlew assembleRelease

# Output: android/app/build/outputs/apk/release/app-release.apk
```

Sideload the APK with:
```bash
adb install android/app/build/outputs/apk/release/app-release.apk
```

---

## Self-hosted offline backend (fully offline, no internet needed)

### Nominatim — address search
```bash
docker run -p 8080:8080 \
  -e PBF_URL=https://download.geofabrik.de/europe/great-britain-latest.osm.pbf \
  mediagis/nominatim:4.3
```
In the app: Settings → API Keys → Nominatim URL → `http://192.168.1.X:8080`

### OSRM — routing fallback
```bash
wget https://download.geofabrik.de/europe/great-britain-latest.osm.pbf

docker run -t -v $(pwd):/data osrm/osrm-backend \
  osrm-extract -p /opt/foot.lua /data/great-britain-latest.osm.pbf

docker run -t -v $(pwd):/data osrm/osrm-backend \
  osrm-partition /data/great-britain-latest.osrm

docker run -t -v $(pwd):/data osrm/osrm-backend \
  osrm-customize /data/great-britain-latest.osrm

docker run -p 5000:5000 -v $(pwd):/data osrm/osrm-backend \
  osrm-routed --algorithm mld /data/great-britain-latest.osrm
```
In the app: Settings → API Keys → OSRM URL → `http://192.168.1.X:5000`

> On an Android emulator, `10.0.2.2` maps to your PC's localhost.

---

## How the offline pathfinder works

1. When you request a route, the app fetches the road network for your area from Overpass API (OpenStreetMap) and caches it in AsyncStorage for 7 days.
2. The A* algorithm finds the shortest-time path through the graph.
3. The graph respects: one-way streets · access=no · motorway-only roads · crosswalks · footways vs carriageways · your walking/driving settings.
4. Once cached, routing works fully offline with zero network calls.
5. The route line is **red** for offline A* routes and **blue** for OSRM fallback.

---

## Settings reference

### Walking
| Setting | Effect |
|---|---|
| Avoid busy roads | Excludes primary/secondary roads with no footway |
| Cross only at crosswalks | Removes road-crossing edges without a `crossing=*` tag |
| Prefer parks & footpaths | Boosts weight of pedestrian/footway edges |
| Avoid stairs | Excludes `highway=steps` edges |
| Wheelchair accessible | Excludes steps + steep/unpaved edges |

### Driving
| Setting | Effect |
|---|---|
| Avoid highways | Excludes motorway and trunk edges |
| Avoid tolls | Excludes `toll=yes` edges |
| Avoid ferries | Excludes `route=ferry` edges |
| Avoid unpaved roads | Excludes track and path edges |
| Prefer scenic routes | Boosts weight of residential/tertiary vs primary roads |
