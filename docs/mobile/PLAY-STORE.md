# Putting FocusFlow on the Play Store

The app is in `mobile/`. GitHub builds it, so no laptop is needed for that part.

| File | Made by | Used for |
|---|---|---|
| `FocusFlow-(number).apk` | the **Android app** workflow, on every push that touches the app | installing on your own phone |
| the same APK on the [Releases page](https://github.com/AHMADMALIK1376/FocusFlow/releases) | the **Android release** workflow, when you create a release with a tag like `app-v1.0.0-test1` | a one-tap download, public to anyone |
| `FocusFlow.aab` | the **Android store build** workflow, when you press Run | uploading to Google Play |

The APK is signed with a public test key. It is fine for trying the app, and Google Play will not accept it.

## 1. Settle the package name
It is `com.ahmadmalik.focusflow` (in `mobile/app.json`). It can **never** change once the app is on Play.

## 2. Make the signing key (once)
This key proves an update comes from you. Make it yourself and never put it in the repository. On a computer, or in
a [GitHub Codespace](https://github.com/codespaces) if you only have a browser (Java must be installed):

```bash
keytool -genkeypair -v -keystore upload.jks -alias focusflow -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 upload.jks
```

Keep `upload.jks` and its password somewhere safe, outside the repository. Delete the Codespace afterwards. Then add
these in GitHub under **Settings > Secrets and variables > Actions**:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | the long text the second command printed |
| `ANDROID_KEYSTORE_PASSWORD` | the password you chose |
| `ANDROID_KEY_ALIAS` | `focusflow` |
| `ANDROID_KEY_PASSWORD` | the same password, unless you chose another for the key |

## 3. Build the store file
GitHub > **Actions** > **Android store build** > **Run workflow**. Download `FocusFlow-store` from the finished run and
unzip it to get `FocusFlow.aab`. The workflow appears there once this work is on `main`.

## 4. The store listing
- **Name:** FocusFlow. **Category:** Education. **Contact email:** one you are happy to show in public.
- **Privacy policy:** `https://focus-flow-two-pi.vercel.app/privacy`
- **Delete account link:** `https://focus-flow-two-pi.vercel.app/settings?open=delete`. In the app it is Settings > Delete account.
- **Pictures:** a 512 x 512 icon, a 1024 x 500 banner and at least two phone screenshots.
- **App access:** Google's reviewers need to log in. Make a separate test account for them, not your own.

## 5. The data safety form
Check these answers yourself before you send them, because you are the one declaring them.

| Question | Answer |
|---|---|
| Is data collected? | Yes: name, email, an optional profile photo, and what is typed into the app (subjects, marks, attendance and so on) |
| Is data shared or sold, or used for ads? | No |
| Is it encrypted on the way? | Yes, HTTPS |
| Can people ask for deletion? | Yes, in the app and on the web |
| Camera and pictures | Used only when someone scans or picks a photo. Scans are read on the phone and not uploaded |
| Technical data | Google's text reader (ML Kit) can send Google device and usage numbers, never the picture or its text. Declare it under "App info and performance" and "Device or other IDs" |

## 6. Permissions Google asks about
The alarms need these. Play Console shows a form for them under **App content** after the first upload.

| Permission | What to answer |
|---|---|
| Full screen intent (`USE_FULL_SCREEN_INTENT`) | Yes, for an alarm: the student sets it, and it rings before a class, exam or deadline. Google may still not switch it on by itself. The app then asks the student to allow it |
| Foreground service, type system exempted | An alarm the student set is ringing. It stops with Stop, Snooze, or after 3 minutes |
| Exact alarms (`SCHEDULE_EXACT_ALARM`) | The student allows it in the phone's settings. If you are asked why: an alarm before a class has to ring at the exact minute |

Google may ask for a short video of an alarm ringing. A screen recording is enough.

## 7. Later, if you want them
- **Google sign-in in the app** needs an Android OAuth client in Google Cloud, made with the package name and the signing
  key's SHA-1. Until then the button is hidden, and Google accounts can use "Forgot password?" to set a password.
- **Reminders sent by the server** need a Firebase project. The app sets its own reminders on the phone, so nothing waits for this.
