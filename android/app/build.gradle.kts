plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.serialization")
}

// Offline play: ship the web game host + games inside the APK (served by WebViewAssetLoader).
// Copies ../src/main/resources/static -> app/src/main/assets/web before every build (generated, git-ignored).
val copyWebAssets by tasks.registering(Sync::class) {
    from(rootProject.file("../src/main/resources/static"))
    into(layout.projectDirectory.dir("src/main/assets/web"))
}
tasks.matching { it.name == "preBuild" }.configureEach { dependsOn(copyWebAssets) }

android {
    // APK file name carries the version, e.g. BhejaFry-v1.0.0-debug.apk
    applicationVariants.all {
        val variant = this
        outputs.all {
            (this as com.android.build.gradle.internal.api.BaseVariantOutputImpl).outputFileName =
                "BhejaFry-v${variant.versionName}-${variant.buildType.name}.apk"
        }
    }

    namespace = "com.bhejafry.app"
    compileSdk = 33

    defaultConfig {
        applicationId = "com.bhejafry.app"
        minSdk = 24
        targetSdk = 33
        versionCode = 10
        versionName = "1.3.0"
        vectorDrawables { useSupportLibrary = true }
        // Crash/error tracking: empty = off. Pass -PbhejaSentryDsn=... or set SENTRY_DSN_ANDROID (CI secret).
        val sentryDsn = (project.findProperty("bhejaSentryDsn") as String?) ?: System.getenv("SENTRY_DSN_ANDROID") ?: ""
        buildConfigField("String", "SENTRY_DSN", "\"$sentryDsn\"")
    }

    buildTypes {
        debug {
            // Emulator -> host machine running the Spring Boot backend.
            buildConfigField("String", "BASE_URL", "\"${(project.findProperty("bhejaBaseUrl") as String?) ?: "http://10.0.2.2:9087"}\"")  // override: -PbhejaBaseUrl=http://<ip>:9087
        }
        release {
            buildConfigField("String", "BASE_URL", "\"https://bhejafry.example.com\"")
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        isCoreLibraryDesugaringEnabled = true   // java.time on minSdk 24
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
        freeCompilerArgs += listOf(
            "-opt-in=androidx.compose.material3.ExperimentalMaterial3Api",
            "-opt-in=androidx.compose.foundation.ExperimentalFoundationApi",
            "-opt-in=kotlinx.serialization.ExperimentalSerializationApi",
        )
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    composeOptions { kotlinCompilerExtensionVersion = "1.5.1" }
    packaging { resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" } }
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.0.3")
    val composeBom = platform("androidx.compose:compose-bom:2023.06.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.animation:animation")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.core:core-ktx:1.10.1")
    implementation("androidx.activity:activity-compose:1.7.2")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.6.1")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.6.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.6.1")
    implementation("androidx.navigation:navigation-compose:2.6.0")
    implementation("androidx.security:security-crypto:1.0.0")
    implementation("androidx.webkit:webkit:1.7.0")
    implementation("io.sentry:sentry-android:7.14.0")
    // Local reminder notifications (no Firebase needed; works offline).
    implementation("androidx.work:work-runtime-ktx:2.8.1")

    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.7.1")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.5.1")
    implementation("com.squareup.retrofit2:retrofit:2.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.11.0")
    implementation("com.squareup.okhttp3:logging-interceptor:4.11.0")
    implementation("com.jakewharton.retrofit:retrofit2-kotlinx-serialization-converter:1.0.0")

    implementation("com.android.billingclient:billing-ktx:6.0.1")
    // Google Sign-In (Play services). Credential Manager needs compileSdk 34, so we use the classic API.
    implementation("com.google.android.gms:play-services-auth:20.7.0")
}
