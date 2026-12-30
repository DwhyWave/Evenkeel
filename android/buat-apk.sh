#!/usr/bin/env bash
# Membuat Evenkeel.apk. Butuh paket Ubuntu: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk
set -e; cd "$(dirname "$0")"; AJ=/usr/lib/android-sdk/platforms/android-23/android.jar; export JAVA_TOOL_OPTIONS=
bash ../build.sh; rm -rf ../build/apk; mkdir -p ../build/apk/{gen,kelas,assets}; B=../build/apk; cp ../build/index.html $B/assets/; mkdir -p $B/assets/bahasa; cp assets/bahasa/*.json $B/assets/bahasa/
aapt package -f -m -J $B/gen -M AndroidManifest.xml -S res -A $B/assets -I $AJ -F $B/a.apk
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath $AJ -d $B/stub -sourcepath stub stub/android/webkit/*.java 2>/dev/null
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath $AJ -classpath $B/stub -d $B/kelas $(find java $B/gen -name '*.java') 2>$B/javac.txt || { cat $B/javac.txt; exit 1; }
dalvik-exchange --dex --min-sdk-version=24 --output=$B/classes.dex $B/kelas
(cd $B && aapt add a.apk classes.dex >/dev/null); zipalign -f -p 4 $B/a.apk $B/b.apk
apksigner sign --ks kunci/bedahpair.jks --ks-pass pass:bedahpair --key-pass pass:bedahpair --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out ../build/Evenkeel.apk $B/b.apk
ls -la ../build/Evenkeel.apk
