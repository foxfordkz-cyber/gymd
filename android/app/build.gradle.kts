plugins {
    id("com.android.application")
}

val host = providers.gradleProperty("gymdHost").get()
require(Regex("[a-z0-9-]+(\\.[a-z0-9-]+)+").matches(host)) {
    "gymdHost is a host name such as gymd.example.com, without https:// and in small letters."
}

android {
    namespace = "io.github.foxfordkz_cyber.gymd"
    compileSdk = 36

    defaultConfig {
        // server/steps.js, src/Steps.jsx and public/steps-app.js know this name, tests/stepsApp.mjs compares.
        applicationId = "io.github.foxfordkz_cyber.gymd"
        minSdk = 28
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        buildConfigField("String", "HOST", "\"$host\"")
        manifestPlaceholders["host"] = host
    }
    buildFeatures.buildConfig = true
    androidResources.localeFilters += listOf("ru", "kk")

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
        // The release build for the emulator in GitHub Actions, which installs nothing unsigned. The debug
        // key is made anew on every machine and is worth nothing.
        create("emulator") {
            initWith(getByName("release"))
            matchingFallbacks += "release"
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    // A list of the libraries for Google Play. This app is not there.
    dependenciesInfo.includeInApk = false
    testOptions.unitTests.isIncludeAndroidResources = true
    // One line for every test, so that the log on GitHub shows what was checked.
    testOptions.unitTests.all { it.testLogging.events("passed", "failed", "skipped") }
}

dependencies {
    implementation("androidx.activity:activity:1.13.1")
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("androidx.work:work-runtime:2.12.0")

    testImplementation("androidx.test:core:1.7.0")
    testImplementation("androidx.work:work-testing:2.12.0")
    testImplementation("com.squareup.okhttp3:mockwebserver:4.12.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
}
