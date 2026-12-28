# Subir a itch.io (Android)

App para subir juegos y archivos a tus proyectos de itch.io desde el móvil. No es una app oficial de itch.io.

- Elige uno o varios archivos, o compártelos con la app desde el gestor de archivos.
- Un `.zip` se sube descomprimido, como hace butler. Un `.apk` se sube tal cual. Varios archivos sueltos se suben juntos como una carpeta.
- Si el canal ya existe, solo se envían los cambios respecto a la versión anterior.
- La subida sigue en segundo plano, con notificación de progreso y botón para cancelar.

Requiere Android 8 o posterior en un móvil de 64 bits (arm64).

## Uso

1. Pulsa **Crear clave en itch.io**, genera una clave API y pégala en la app. Se guarda cifrada con el Android Keystore.
2. Elige el proyecto. La API de itch.io no permite crear proyectos ni cambiar textos o capturas: para eso, los botones **Crear proyecto** y **Editar página** abren la web.
3. Elige los archivos y el canal (`html5`, `android`, `windows`…). itch.io deduce la plataforma del nombre del canal.
4. Pulsa **Subir**.

En un juego web, tras la primera subida hay que marcar en la página del proyecto que el archivo se juega en el navegador. Las siguientes versiones lo conservan.

## Cómo está hecha

- `app/`: la app, en Kotlin y sin dependencias externas.
- El logo de XamSav sale de `docs/favicon.svg`. La tipografía es Lato (licencia OFL, en `app/src/main/assets/lato-licencia.txt`).
- `engine/`: el motor de subida, en Go. Adapta `butler push` sobre las librerías oficiales de itch.io (licencia MIT, en `engine/LICENSE-butler`). Se empaqueta como `libengine.so` y la app lo ejecuta como un proceso aparte.

## Compilar

Hacen falta JDK 17 o posterior, Go 1.26 o posterior y el SDK de Android (`ANDROID_HOME`).

```sh
./gradlew assembleRelease        # app/build/outputs/apk/release/app-release.apk
(cd engine && go test ./...)     # tests del motor contra un itch.io simulado
```

Sin configurar nada, el APK se firma con la clave de depuración de tu equipo. Para usar tu propia clave, define `ITCH_UPLOADER_KEYSTORE`, `ITCH_UPLOADER_KEYSTORE_PASSWORD` e `ITCH_UPLOADER_KEY_ALIAS`. Android solo instala una actualización encima si está firmada con la misma clave.

Para probar en un emulador x86_64 contra el servidor simulado:

```sh
(cd engine && FAKE_ITCH=:8080 FAKE_ITCH_URL=http://10.0.2.2:8080 go test -run TestServe -timeout 0 .)
./gradlew assembleRelease -Pemulator -PitchServer=http://10.0.2.2:8080
```
