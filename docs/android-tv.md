# The app for the TV

An app for Fire TV, Google TV and Android TV. It opens the site of the game, full screen. **The game is not inside it**: when the site changes, every TV already has the new version, and nobody installs anything again. The phones need no app: they use the browser, with the QR code.

It exists because a browser on a TV is uncomfortable. The app has an icon on the home screen and does what a site cannot do alone:

- **Remote control:** the arrows move, OK presses. Back closes whatever is open, asks before closing the room, and leaves from the first screen.
- **Sound** from the start, without touching anything. It stops when somebody leaves the app.
- **The screen stays on** in the middle of a match.
- **No internet:** it says so, keeps trying, and opens the game by itself when the connection is back. If it drops in the middle of a room, the room stays there.
- **Little memory:** if the TV ends the page, the app opens it again.

It is one Java file, without libraries, and takes about 90 KB. It only asks for internet access, and only opens the address of the game.

## Getting the APK

An APK is the file that installs an app on Android. The latest one is always at:

```
https://github.com/Nogueira94/tvparty/releases/latest/download/tv-party-games.apk
```

### Installing on a Fire TV

1. Install **Downloader** from the Amazon Appstore.
2. Open **Settings → My Fire TV → Developer options → Install unknown apps** and allow Downloader. If "Developer options" is not there, open **About** and press OK seven times on the name of the TV.
3. In Downloader, type the address above and choose **Install**.

If the home screen keeps the old icon after an update, uninstall the app and install it again. Nothing is lost.

The names may change a little from one version to another. TVs with **Vega OS**, the newer system of some Amazon sticks, do not install APKs.

## Making a new release

Only needed when the app itself changes, not the game.

On GitHub: **Actions → TV app → Run workflow**, and type a version higher than the last one. A few minutes later it is in the releases. A tag does the same: `git tag tv-v1.0.1 && git push origin tv-v1.0.1`.

### Signing

Android only updates an app when the new one is signed with the same key. The key is **not** in this repository. The pipeline reads it from two secrets, and whoever has the key sends them once:

```bash
base64 -i ~/.tvpartygames/android.p12 | gh secret set TV_KEYSTORE
sed -n 's/^storePassword=//p' ~/.tvpartygames/android.properties | tr -d '\n' | gh secret set TV_KEYSTORE_PASSWORD
```

**Keep a copy of the folder `~/.tvpartygames` somewhere safe.** Without the key, people would have to uninstall the app to get a new version. To make a key from zero:

```bash
mkdir -p -m 700 ~/.tvpartygames && cd ~/.tvpartygames && umask 077
export TVPASS=$(openssl rand -hex 24)
keytool -genkeypair -storetype PKCS12 -keystore android.p12 -storepass:env TVPASS -alias tv -keyalg RSA -keysize 4096 -validity 18250 -dname "CN=TV Party Games"
printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=tv\nkeyPassword=%s\n' "$PWD/android.p12" "$TVPASS" "$TVPASS" > android.properties
```

## Building on your computer

You need Java 17 or later and the Android SDK (it comes with Android Studio).

```bash
cd android-tv
export ANDROID_HOME=~/Library/Android/sdk   # on macOS
./gradlew assembleRelease                   # build/outputs/apk/release
```

`-PgameUrl=https://example.com` points the app to another server. The address has to use HTTPS, except in the debug version.

`node android-tv/art.mjs` draws the banner and the icon again, if the logo changes. Fire TV only looks at the square icon, and only if it is in a `drawable` folder. Google TV and Android TV show the banner.

## Testing

The tests play with the real app, inside an Android device or emulator, and press the buttons of the remote. Any emulator will do, in landscape and 1920 × 1080.

```bash
pnpm build && PORT=3001 pnpm start          # a server, in another terminal
cd android-tv && ./gradlew installDebug -PgameUrl=http://10.0.2.2:3001 && cd ..   # 10.0.2.2 is this computer, seen from the emulator

export ANDROID_TV=emulator-5554 BASE_URL=http://localhost:3001
node e2e/android-tv.mjs                     # what only the app does (about a minute)
node e2e/stop.mjs match                     # and any match of e2e/, with the app as the TV
```

The pipeline checks that the app builds. It does not run these: they need an emulator.
