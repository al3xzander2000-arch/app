# React Native
-keep class com.facebook.react.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }

# MapLibre
-keep class org.maplibre.** { *; }
-keep class com.mapbox.** { *; }

# OkHttp / networking
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class okhttp3.** { *; }
-keep interface okhttp3.** { *; }

# SQLite
-keep class org.sqlite.** { *; }
-keep class org.sqlite.database.** { *; }

# Location services
-keep class com.google.android.gms.location.** { *; }

# Alex Maps Java classes — never obfuscate these
-keep class com.alexmaps.** { *; }

# Keep R class fields
-keepclassmembers class **.R$* { public static <fields>; }

# Prevent stripping of serialisable/parcelable
-keepclassmembers class * implements java.io.Serializable {
    static final long serialVersionUID;
    private static final java.io.ObjectStreamField[] serialPersistentFields;
    private void writeObject(java.io.ObjectOutputStream);
    private void readObject(java.io.ObjectInputStream);
    java.lang.Object writeReplace();
    java.lang.Object readResolve();
}

# AsyncStorage / RN community packages
-keep class com.reactnativecommunity.asyncstorage.** { *; }

# TTS
-keep class com.github.barteksc.pdfviewer.** { *; }
