import java.util.Properties

plugins { id("com.android.application") version "9.3.1" }

val appVersion: String = providers.gradleProperty("appVersion").get()

/** The key that signs the app lives outside this repository: see "Signing" in docs/android-tv.md. */
val signing = Properties().apply {
    val home = providers.systemProperty("user.home").get()
    val from = file(providers.gradleProperty("signingFile").getOrElse("$home/.tvpartygames/android.properties"))
    if (from.exists()) from.inputStream().use(::load)
}

android {
    namespace = "fun.tvparty.tv"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "fun.tvparty.tv"
        minSdk = 23
        targetSdk = 36
        versionName = appVersion
        // 1.2.3 is 10203. Android only updates to a higher number
        versionCode = appVersion.split(".").map(String::toInt).also { require(it.size == 3 && it.all { n -> n in 0..99 }) { "appVersion must look like 1.2.3" } }
            .reduce { all, n -> all * 100 + n }
        buildConfigField("String", "GAME_URL", "\"${providers.gradleProperty("gameUrl").get().trimEnd('/')}\"")
    }
    buildFeatures { buildConfig = true }

    if (!signing.isEmpty) signingConfigs.create("release") {
        storeFile = file(signing.getProperty("storeFile"))
        storePassword = signing.getProperty("storePassword")
        keyAlias = signing.getProperty("keyAlias")
        keyPassword = signing.getProperty("keyPassword")
    }
    buildTypes {
        // Can live next to the real one, and accepts a server without HTTPS on this computer
        debug { applicationIdSuffix = ".debug" }
        release { signingConfig = signingConfigs.findByName("release") }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    // The lettering of the site, for the screen without internet
    sourceSets.getByName("main").assets.directories.add("../apps/web/src/assets")
    lint {
        warningsAsErrors = true
        // Newer tools come out all the time: that must not break the build of a version that works
        disable += setOf("AndroidGradlePluginVersion", "GradleDependency", "OldTargetApi")
        // These ask for the sizes and the shapes of the icons of a phone
        disable += setOf("IconDensities", "IconMissingDensityFolder", "IconLauncherShape")
    }
}
