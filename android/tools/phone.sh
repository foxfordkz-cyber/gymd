#!/bin/sh
# The release build on an emulator, run by .github/workflows/android.yml:
#   sh android/tools/phone.sh app-emulator.apk <folder for pictures>
# It proves what the unit tests replace: the Keystore, Health Connect, WorkManager without the permissions
# that it usually brings along, and that R8 has thrown nothing needed away. The site is gymd.invalid.
# Android 9 is the oldest one that the app supports. Health Connect is not a part of it and is not installed.
set -eu
apk=$1
out=$2
id=io.github.foxfordkz_cyber.gymd
key=gymd_steps_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
mkdir -p "$out"

texts() {
    adb exec-out uiautomator dump /dev/tty 2>/dev/null | grep -oE ' (text|package)="[^"]+"' | sort -u || true
}
fail() {
    echo "FAILED: $1"
    texts
    adb exec-out screencap -p > "$out/failed.png" || true
    adb logcat -d > "$out/logcat.txt" || true
    exit 1
}
# Waits for a text on the screen.
see() {
    n=0
    until adb exec-out uiautomator dump /dev/tty 2>/dev/null | grep -qF "$1"; do
        n=$((n + 1))
        [ "$n" -lt 20 ] || fail "\"$1\" is not on the screen"
        sleep 2
    done
    echo "ok: $1"
}
# From Android 14 on Health Connect is a part of the system.
question_and_work() {
    sleep 8
    adb exec-out screencap -p > "$out/2-question.png"
    adb shell dumpsys activity activities | grep -m1 -i "topResumedActivity" || true
    texts

    adb shell pm grant "$id" android.permission.health.READ_STEPS
    adb shell pm grant "$id" android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND
    adb shell am force-stop "$id"
    adb shell am start -W -n "$id/.MainActivity" > /dev/null
    # The emulator does not walk. "Шаги не прочитались" would mean that Health Connect refused the question.
    see "Шагов пока нет"
    adb exec-out screencap -p > "$out/3-no-steps.png"

    adb shell dumpsys jobscheduler | grep -q "$id/androidx.work.impl.background.systemjob.SystemJobService" ||
        fail "the hourly work is not planned"
    echo "ok: the hourly work is planned"
}

adb install -r "$apk"
adb logcat -c
adb shell am start -W -n "$id/.MainActivity" > /dev/null
# Without Health Connect the app asks for it first, with a key and without one.
if [ "$(adb shell getprop ro.build.version.sdk)" -lt 34 ]; then first="Нужен Health Connect"; else first="Телефон не подключён"; fi
see "$first"
adb exec-out screencap -p > "$out/1-start.png"

# The link as a browser sends it. Health Connect asks its question without another tap.
adb shell "am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'https://gymd.invalid/steps-app#key=$key' $id" > /dev/null
if [ "$first" = "Нужен Health Connect" ]; then
    see "Установить Health Connect"
    adb exec-out screencap -p > "$out/2-install.png"
else
    question_and_work
fi

adb logcat -d > "$out/logcat.txt"
! grep -q "0123456789abcdef0123456789abcdef" "$out/logcat.txt" || fail "the key is in the log of the phone"
! grep -E "FATAL EXCEPTION|SecurityException.*$id" "$out/logcat.txt" || fail "the app has crashed"
echo "ok: no key and no crash in the log"

adb root > /dev/null
adb wait-for-device
file=$(adb shell cat "/data/data/$id/shared_prefs/gymd.xml")
echo "$file" | grep -q 'name="key"' || fail "the key was not stored"
! echo "$file" | grep -q "gymd_steps_" || fail "the key is stored in plain text"
echo "ok: the stored key is encrypted"
