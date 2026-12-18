# Lumina for Fire Stick

## Quick Method: Silk Browser (No Install Needed)
1. On your Fire Stick, open **Silk Browser** (pre-installed)
2. Navigate to: `https://lumina-app-emb10yi.vercel.app/`
3. Log in with your password
4. Bookmark it or add to home screen

## D-Pad Navigation
The app includes D-pad/remote control support when accessed from Fire Stick.
Use the directional pad to navigate between items and the Select button to click.

## APK Build (Advanced)
To build a native APK for sideloading:
1. Install Android Studio on your computer
2. Open this folder as a project (or use the Gradle wrapper)
3. Run `./gradlew assembleDebug`
4. The APK will be at `app/build/outputs/apk/debug/app-debug.apk`

### Sideloading on Fire Stick
1. On Fire Stick: Settings → My Fire TV → Developer Options → Install Unknown Apps → allow
2. Install "Downloader" app from Amazon Appstore on Fire Stick
3. Transfer APK via Downloader (use a file hosting URL) or via ADB:
   ```
   adb connect <firestick-ip>
   adb install app-debug.apk
   ```
