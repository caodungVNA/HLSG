import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Server URL baked into the build; override with -PapiUrl=https://map.example.com or the API_URL environment variable.
// A malformed value (e.g. an unexpanded shell variable like "$u") stops the build instead of shipping a broken app.
val apiUrl: String = ((project.findProperty("apiUrl") as String?)?.takeIf { it.isNotBlank() }
    ?: System.getenv("API_URL")?.takeIf { it.isNotBlank() }
    ?: "https://incident404.com").trim().trimEnd('/')
if (!Regex("""^https?://([A-Za-z0-9.-]+\.[A-Za-z]{2,}|\d{1,3}(\.\d{1,3}){3})(:\d+)?(/.*)?$""").matches(apiUrl)) {
    throw GradleException("apiUrl is not a valid http(s) URL: '$apiUrl'")
}

val keystoreProperties = Properties().apply {
    val f = rootProject.file("key.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "vn.trackerrt.wear"
    compileSdk = 36

    defaultConfig {
        // Same applicationId as the phone app is recommended by Google for paired Wear OS apps,
        // but a standalone watch app may use its own. Keep in sync with app/android if you pair them.
        applicationId = "vn.trackerrt.trackerrt"
        minSdk = 30
        targetSdk = 36
        // Phone and watch share one Google Play listing, so their version codes must never collide:
        // watch = 1,000,000 + phone build number, version name = phone version (both from app/pubspec.yaml).
        val phoneVersion = Regex("""^version:\s*([\d.]+)\+(\d+)""", RegexOption.MULTILINE)
            .find(rootProject.file("../app/pubspec.yaml").readText())
            ?: throw GradleException("app/pubspec.yaml has no 'version: x.y.z+n' line")
        versionCode = 1_000_000 + phoneVersion.groupValues[2].toInt()
        versionName = phoneVersion.groupValues[1]
        buildConfigField("String", "API_URL", "\"$apiUrl\"")
    }

    signingConfigs {
        if (keystoreProperties.containsKey("storeFile")) {
            create("release") {
                storeFile = file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // -Psideload=true: the APKs handed out on GitLab / GitHub keep the debug key of every earlier APK, so phones update in
            // place; Google Play builds (no flag) use the upload key
            signingConfig = if (project.findProperty("sideload") == "true") signingConfigs.getByName("debug")
                else signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.01.01")
    implementation(composeBom)
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.wear.compose:compose-material:1.4.1")
    implementation("androidx.wear.compose:compose-foundation:1.4.1")
    implementation("androidx.wear:wear:1.3.0")
    implementation("androidx.wear:wear-input:1.2.0")
    // opens the sign-in page on the paired phone (the watch itself cannot show Google sign-in)
    implementation("androidx.wear:wear-remote-interactions:1.1.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("com.google.android.gms:play-services-location:21.3.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("io.socket:socket.io-client:2.1.1") {
        exclude(group = "org.json", module = "json")
    }
    debugImplementation("androidx.compose.ui:ui-tooling")
}
