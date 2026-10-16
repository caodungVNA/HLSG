# socket.io-client / engine.io use reflection-free code but keep their public API intact
-keep class io.socket.** { *; }
-dontwarn io.socket.**
-dontwarn okhttp3.**
-dontwarn okio.**
