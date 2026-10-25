# R8 rules for the TrackerRT Android app (Flutter adds its own engine rules; plugins ship their consumer rules).

# Flutter references Play Core classes for deferred components, which this app does not use.
-dontwarn com.google.android.play.core.**

# Keep the plugin registrant that Flutter calls by reflection.
-keep class io.flutter.plugins.GeneratedPluginRegistrant { *; }
