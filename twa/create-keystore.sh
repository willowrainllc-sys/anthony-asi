#!/bin/sh
# Anthony Asi upload keystore — run this, type YOUR password at the prompts.
# The password never goes to anyone else. Store it in your password manager.
KEYTOOL="$HOME/workspace/tools/android-studio/jbr/bin/keytool"
[ -x "$KEYTOOL" ] || KEYTOOL=keytool
"$KEYTOOL" -genkeypair -v -keystore "$(dirname "$0")/android.keystore" -alias android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=WILLOW RAIN COMPANY LLC, O=WILLOW RAIN COMPANY LLC, L=Mabelvale, ST=Arkansas, C=US"
echo "Done. Now run: $KEYTOOL -list -v -keystore $(dirname "$0")/android.keystore -alias android  (to see the SHA-256 fingerprint)"
