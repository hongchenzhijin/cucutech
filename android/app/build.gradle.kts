import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

// Secrets live in android/local.properties (gitignored), never in code.
// See android/local.properties.example for the keys.
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun secret(name: String, default: String = ""): String =
    (localProps.getProperty(name) ?: default).trim().replace("\\", "\\\\").replace("\"", "\\\"")

android {
    namespace = "com.cucutech"
    // Current Compose/AndroidX libraries need compileSdk 37. targetSdk stays 36 until tested on 37.
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        applicationId = "com.cucutech"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"

        // AI provider settings (any OpenAI-compatible endpoint: OpenAI, Muse if compatible, a proxy later).
        buildConfigField("String", "LLM_API_KEY", "\"${secret("LLM_API_KEY")}\"")
        buildConfigField("String", "LLM_BASE_URL", "\"${secret("LLM_BASE_URL", "https://api.openai.com/v1")}\"")
        buildConfigField("String", "LLM_MODEL", "\"${secret("LLM_MODEL", "gpt-4o-mini")}\"")
        // Cloud voice (ILMU's ilmu-tts / ilmu-asr) with the same key; empty = the phone's own voice.
        buildConfigField("String", "SPEECH_TTS_MODEL", "\"${secret("SPEECH_TTS_MODEL")}\"")
        buildConfigField("String", "SPEECH_STT_MODEL", "\"${secret("SPEECH_STT_MODEL")}\"")
        buildConfigField("String", "SPEECH_VOICE", "\"${secret("SPEECH_VOICE")}\"")
        buildConfigField("String", "SPEECH_LANGS", "\"${secret("SPEECH_LANGS")}\"")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui.tooling.preview)
    debugImplementation(libs.androidx.compose.ui.tooling)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.savedstate.ktx)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.okhttp)

    testImplementation(libs.junit)
}
