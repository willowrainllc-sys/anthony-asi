# Anthony Asi — TWA (Trusted Web Activity) Build

**Status: ready-to-sign project, builds verified end-to-end. Nothing has been uploaded anywhere. No keystore exists yet — signing is the owner's step.**

Site wrapped: `https://anthony-asi.netlify.app`
Package name (DRAFT): `com.anthonyasi.app`
Project root: `~/workspace/anthony-asi-app/twa/`

> ⚠️ **PACKAGE NAME IS PERMANENT.** Once an app is uploaded to Google Play under a
> package name, that name can never be changed, reused, or transferred to a different
> app. `com.anthonyasi.app` is a draft choice. **The owner must confirm this exact
> name before any upload.**

---

## What exists now

### Android project (Bubblewrap-generated, verified on disk)
`~/workspace/anthony-asi-app/twa/`

- `twa-manifest.json` — Bubblewrap source config (host `anthony-asi.netlify.app`,
  launch URL `/`, theme/background `#080B13`, fallback type `customtabs`).
  Its `signingKey` block contains **placeholders only** (`./android.keystore`,
  alias `android`) — **that file does not exist and no keystore was created.**
- `app/build.gradle` — applicationId `com.anthonyasi.app`, versionCode 1,
  versionName `1.0.0`, compileSdk 36, targetSdk 36, minSdk 24 (raised from the
  template's 21 — androidbrowserhelper 2.7.4 requires 24), dependency
  `com.google.androidbrowserhelper:androidbrowserhelper:2.7.4`.
  **No `signingConfigs` block.**
- `app/src/main/java/com/anthonyasi/app/` — Application, DelegationService,
  LauncherActivity (standard Bubblewrap template).
- `app/src/main/AndroidManifest.xml` — includes the `autoVerify` App Links
  intent-filter for the host and the `asset_statements` meta-data (this is what
  makes the app a real TWA once `assetlinks.json` is live — see below).
- Full resource set: launcher + maskable icons at all densities, splash assets,
  `store_icon.png`.

### Verified build outputs
- `app/build/outputs/apk/debug/app-debug.apk` — **BUILD SUCCESSFUL**
  (8,237,605 bytes; signed only with Gradle's auto-generated *debug* key, which is
  a local test signature, **not** an upload key). Badging verified:
  `com.anthonyasi.app`, versionCode 1, versionName `1.0.0`, minSdk 24, targetSdk 36.
- `app/build/outputs/bundle/release/app-release.aab` — **BUILD SUCCESSFUL**
  (3,710,514 bytes). Checked: contains **no signature entries** (0 `META-INF/*.RSA/*.SF`)
  — it is genuinely unsigned and ready for the owner's signing step.

### Site assets (ready to deploy to the Netlify site)
`~/workspace/anthony-asi-app/twa/site-assets/`

- `manifest.webmanifest` — name/short_name "Anthony Asi", `display: standalone`,
  portrait, theme/background `#080b13`, start_url/scope `/`.
- `icons/icon-512.png`, `icon-192.png`, `icon-144.png`, `icon-maskable-512.png` —
  generated from the verified electric-ant crest
  (`~/workspace/tiktok-live/ant-host-avatar.webp`, 1600×1600; head-framed crop for the
  standard icons, head at ~72% on the `#080b13` background for the maskable icon).

### Build-environment support files
- `local-maven/` — 419-file local Maven mirror (see "Environment notes").
- `mirror-init.gradle` — Gradle init script that prepends the local mirror and
  forces one coherent Kotlin stdlib version (2.1.20). Lives **outside** the
  generated project's own files; the project builds unmodified on a normal network.

---

## Live-site blockers (must be fixed before the TWA behaves as a real app)

1. **The Netlify site is not publicly reachable.** An anonymous fetch of
   `https://anthony-asi.netlify.app` returns a Netlify edge-access "Login Redirect"
   page (project shows a "Private" badge, site_id
   `2be74004-fc41-4c5e-83b5-5b9f90f9355f`). A TWA requires the site to load for
   anyone. The owner must make the site public.
2. **No web manifest or icons are deployed yet.** The deployed `index.html` has no
   `<link rel="manifest">` and there is no `public/` assets folder. Deploy
   `site-assets/manifest.webmanifest` and `site-assets/icons/` to the site root
   and add `<link rel="manifest" href="/manifest.webmanifest">` to `index.html`.
3. **No `assetlinks.json` yet** — it can only be created after the signing key
   exists (step 3 below). Without it, the app still installs and runs, but
   Android shows it in a Custom Tab **with a URL bar** instead of full-screen.

---

## Remaining owner steps (exact)

### 1. Confirm the package name
Decide that `com.anthonyasi.app` is final. Everything below is keyed to it.

### 2. Create the upload keystore (owner only, password via the secure route)
Run this **on the owner's side** (or in a session where the owner types the
password through the Secure Vault flow — the password must never be shared with
the agent or stored in the project):

```bash
keytool -genkeypair -v \
  -keystore android.keystore \
  -alias android \
  -keyalg RSA -keysize 2048 -validity 10000
```

Place `android.keystore` in `~/workspace/anthony-asi-app/twa/` afterwards
(it is listed in `twa-manifest.json` as `./android.keystore`, alias `android`).
Back the file and its password up in the owner's password manager — **losing
this key before enrolling in Play App Signing means losing the ability to
update the app.**

### 3. Publish the Digital Asset Links file
Get the key's SHA-256 fingerprint:

```bash
keytool -list -v -keystore android.keystore -alias android
```

Create `assetlinks.json`:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.anthonyasi.app",
    "sha256_cert_fingerprints": ["<SHA-256 fingerprint from the command above>"]
  }
}]
```

Host it at exactly:
`https://anthony-asi.netlify.app/.well-known/assetlinks.json`
(publicly reachable, served as `application/json`, no redirects).

Note: if the owner enrolls in **Play App Signing** (recommended, and the
default for new apps), Google re-signs the app with a Play-held key — the
fingerprint that matters for assetlinks is then the **app signing key
certificate SHA-256 shown in Play Console → Release → Setup → App signing**,
not the upload key's. Many publishers list **both** fingerprints in the file.

### 4. Make the site public and deploy the manifest/icons
Per "Live-site blockers" above: remove the Netlify edge-access gating, deploy
`site-assets/manifest.webmanifest` + `site-assets/icons/`, and link the
manifest from `index.html`.

### 5. Sign the AAB
With the keystore in place, either let Bubblewrap do it
(`bubblewrap build`, which will prompt for the keystore password), or sign
the already-built bundle directly:

```bash
jarsigner -verbose -sigalg SHA256withRSA -digestalg SHA-256 \
  -keystore android.keystore \
  app/build/outputs/bundle/release/app-release.aab android
```

### 6. Play Console listing and upload
Under the verified developer account (**ANTIDEV19**): create the app,
complete the store listing (title, descriptions, screenshots, feature
graphic), provide a **privacy policy URL** (host it on the site, e.g.
`https://anthony-asi.netlify.app/privacy`), complete the content-rating and
data-safety forms, upload the signed AAB, and roll out.

### 7. AdMob link
Once the Play listing exists, link it in AdMob ("Link to app store") for the
existing apps — this is the step that lifts the "limited ad serving" state
noted on the AdMob account.

---

## Environment notes (this VM / sandbox)

- **Java and Node cannot download through this sandbox's egress proxy** — the
  proxy terminates TLS handshakes mid-stream (`SSLHandshakeException`,
  "SSL peer shut down incorrectly"). `curl` works. All toolchain pieces were
  therefore fetched with curl:
  - **Temurin OpenJDK 17.0.20.1+1** at `~/workspace/tools/jdk-17`
    (Bubblewrap's pinned Gradle 8.11.1 / AGP 8.9.1 needs JDK 17; the Android
    Studio JBR is JDK 25, too new).
  - **SDK additions** in `~/workspace/tools/android-sdk/`: `platforms/android-36`
    is the **base** platform (`platform-36_r02.zip`, `IsBaseSdk=true`). The
    extension build first installed (`platform-36-ext19`, package path
    `platforms;android-36-ext19`) is preserved at
    `~/workspace/tools/sdk-backup/android-36-ext19` — AGP cannot use an
    extension platform as the compile target. `build-tools/36.1.0` alongside
    the pre-existing 35.0.0.
  - **Gradle dependencies** are served from the project-local mirror
    (`twa/local-maven/`, 419 files) via `mirror-init.gradle`, including the
    Gradle Module Metadata (`.module`) files for the multiplatform modules
    (androidx.annotation, androidx.collection, kotlinx-coroutines-core,
    kotlin-stdlib) — without them, POM-only resolution puts both a facade and
    its JVM variant on the classpath and the build fails on duplicates.
- **Gradle daemon quirk:** daemon communication requires IPv4 loopback in this
  sandbox; builds must pass `-Djava.net.preferIPv4Stack=true` (client) and in
  `-Dorg.gradle.jvmargs`, plus `GRADLE_OPTS="-Djava.net.preferIPv4Stack=true"`.
- Rebuild command (from `~/workspace/anthony-asi-app/twa/`):

```bash
export JAVA_HOME=~/workspace/tools/jdk-17
export ANDROID_HOME=~/workspace/tools/android-sdk
export ANDROID_SDK_ROOT=~/workspace/tools/android-sdk
export GRADLE_USER_HOME=/home/hatch/workspace/.gradle-user-home
export GRADLE_OPTS="-Djava.net.preferIPv4Stack=true"
~/workspace/tools/gradle-8.11.1/bin/gradle -I mirror-init.gradle \
  -Djava.net.preferIPv4Stack=true \
  -Dorg.gradle.jvmargs="-Xmx1536m -Dfile.encoding=UTF-8 -Djava.net.preferIPv4Stack=true" \
  assembleDebug bundleRelease
```

  On a normal (non-proxied) machine none of this is needed: plain
  `bubblewrap build` / `./gradlew bundleRelease` with JDK 17 works, since
  `mirror-init.gradle` is only passed explicitly with `-I`.
- `bubblewrap doctor` passed against this toolchain
  (`~/.bubblewrap/config.json` points at the JDK 17 and SDK paths above).

---

## Guardrails honored

- **No keystore was generated.** `find` across `~/workspace/anthony-asi-app`
  for `*.keystore` / `*.jks` returns 0 files. No passwords were created,
  requested in plaintext, or stored anywhere.
- **Nothing was uploaded** to Play Console or anywhere else; no browser was
  used at all in this task.
- The release AAB is unsigned and stays that way until the owner signs it.
