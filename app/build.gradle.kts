import java.util.Properties

plugins {
    id("com.android.application")
}

// Release signing material is never committed. See tools/gen-keystore.sh.
// Locally the values come from keystore.properties; on CI they come from GitHub
// Secrets exposed as environment variables (see .github/workflows/android.yml).
val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) keystorePropsFile.inputStream().use { load(it) }
}

fun envOrNull(name: String): String? = System.getenv(name)?.takeIf { it.isNotBlank() }

val signingStoreFile = keystoreProps.getProperty("storeFile") ?: envOrNull("KEYSTORE_PATH")
val signingStorePassword = keystoreProps.getProperty("storePassword") ?: envOrNull("KEYSTORE_PASSWORD")
val signingKeyAlias = keystoreProps.getProperty("keyAlias") ?: envOrNull("KEY_ALIAS")
val signingKeyPassword = keystoreProps.getProperty("keyPassword") ?: envOrNull("KEY_PASSWORD")
val hasSigningConfig = signingStoreFile != null &&
    signingStorePassword != null &&
    signingKeyAlias != null &&
    signingKeyPassword != null

android {
    namespace = "dev.hrism37.totp"
    compileSdk = 35
    buildToolsVersion = "35.0.0"

    defaultConfig {
        applicationId = "dev.hrism37.totp"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        if (hasSigningConfig) {
            create("release") {
                storeFile = rootProject.file(signingStoreFile!!)
                storePassword = signingStorePassword
                keyAlias = signingKeyAlias
                keyPassword = signingKeyPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasSigningConfig) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = false
    }
}
