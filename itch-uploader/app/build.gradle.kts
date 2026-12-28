import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// -PitchServer=http://10.0.2.2:8080 apunta la app a un servidor de pruebas.
val itchServer = providers.gradleProperty("itchServer").getOrElse("")

android {
    namespace = "es.xamsav.itchuploader"
    compileSdk = 36

    defaultConfig {
        applicationId = "es.xamsav.itchuploader"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "1.1"
        buildConfigField("String", "ITCH_SERVER", "\"$itchServer\"")
        // solo el servidor de pruebas usa http
        manifestPlaceholders["cleartext"] = itchServer.startsWith("http:").toString()
    }

    // Sin estas variables, la release se firma con la clave de depuración local.
    val keystore = System.getenv("ITCH_UPLOADER_KEYSTORE")
    if (keystore != null) {
        signingConfigs.create("release") {
            storeFile = file(keystore)
            storePassword = System.getenv("ITCH_UPLOADER_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("ITCH_UPLOADER_KEY_ALIAS")
            keyPassword = System.getenv("ITCH_UPLOADER_KEYSTORE_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (keystore != null) "release" else "debug")
        }
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    // Android solo deja ejecutar binarios desde la carpeta de librerías nativas,
    // así que el motor tiene que quedar extraído ahí al instalar.
    packaging { jniLibs { useLegacyPackaging = true } }
    sourceSets["main"].jniLibs.srcDir(layout.buildDirectory.dir("engine"))
    lint { warningsAsErrors = false; abortOnError = true }
}

kotlin { compilerOptions { jvmTarget = JvmTarget.JVM_17 } }

// Motor de subida en Go, como binario estático de Linux: no depende de las
// librerías de Android ni del NDK. x86_64 solo hace falta en el emulador (-Pemulator).
val engines = buildMap {
    put("arm64-v8a", "arm64")
    if (providers.gradleProperty("emulator").isPresent) put("x86_64", "amd64")
}
engines.forEach { (abi, goArch) ->
    val task = tasks.register<Exec>("buildEngine-$abi") {
        val output = layout.buildDirectory.file("engine/$abi/libengine.so")
        inputs.property("goArch", goArch)
        inputs.files(fileTree(rootDir.resolve("engine")) { include("*.go", "go.mod", "go.sum") })
        outputs.file(output)
        workingDir = rootDir.resolve("engine")
        environment("CGO_ENABLED" to "0", "GOOS" to "linux", "GOARCH" to goArch)
        commandLine(
            "go", "build", "-trimpath", "-ldflags=-s -w -buildid=",
            "-o", output.get().asFile.path, "."
        )
    }
    tasks.named("preBuild") { dependsOn(task) }
}
