#!/bin/bash
# Silicon Hall iOS 1.3.0 (11): three new exhibits and Pond Hop on top of the shipped 1.2.0 project.
export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
clear
OUT="$HOME/sh-build"; mkdir -p "$OUT"; LOG="$OUT/build13.log"; : > "$LOG"
say() { echo "== $*" | tee -a "$LOG"; }
SRC="$HOME/sh12"; W="$HOME/sh13"
[ -d "$SRC/ios/App" ] && [ -d "$SRC/node_modules" ] || { say "RESULT: 1.2.0 project not found"; exit 1; }
say "copying the 1.2.0 project to $W..."
rm -rf "$W"; cp -R "$SRC" "$W" && cd "$W" || { say "RESULT: copy failed"; exit 1; }
curl -sf --location -o "$OUT/sh13.zip" "https://codeload.github.com/speedwayridersnyc-gif/FiberX/zip/71fc40fea746fcce8b8fc64bd8ffdb39272a9068" || { say "RESULT: download failed"; exit 1; }
rm -rf "$OUT/sh13src"; mkdir "$OUT/sh13src"; unzip -q "$OUT/sh13.zip" -d "$OUT/sh13src" || { say "RESULT: unzip failed"; exit 1; }
D=$(ls -d "$OUT"/sh13src/*/ | head -1)
for d in app components lib public; do [ -d "$D$d" ] || { say "RESULT: source missing $d"; exit 1; }; rm -rf "$W/$d"; cp -R "$D$d" "$W/$d"; done
cp "$D/package.json" "$D/tsconfig.json" "$W/"
grep -q "silicon-4000" lib/machines.ts && grep -q "isGated = () => false" lib/unlock.ts && [ -f components/games/PondHop.tsx ] && [ -f components/games/RockStorm.tsx ] && say "new source in place" || { say "RESULT: new files missing"; exit 1; }
say "building web app..."; npm run build:static >> "$LOG" 2>&1 || { tail -8 "$LOG"; say "RESULT: web build failed"; exit 1; }
[ -d out/machine/silicon-4000 ] && [ -d out/machine/silicon-meadow ] && [ -d out/play/pond-hop ] || { say "RESULT: build is missing pages"; exit 1; }
say "cap sync ios..."; npx cap sync ios >> "$LOG" 2>&1 || { tail -8 "$LOG"; say "RESULT: cap sync failed"; exit 1; }
cd ios/App
ARCH="$OUT/SiliconHall-1.3.0-11.xcarchive"; rm -rf "$ARCH"
say "archiving (a few minutes)..."
xcodebuild -workspace App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$ARCH" DEVELOPMENT_TEAM=NJSV78Z9WY CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" \
  MARKETING_VERSION=1.3.0 CURRENT_PROJECT_VERSION=11 archive >> "$LOG" 2>&1
if [ ! -d "$ARCH" ]; then grep -E "error:|BUILD FAILED|ARCHIVE FAILED" "$LOG" | tail -8; say "RESULT: archive failed (see $LOG)"; exit 1; fi
V=$(/usr/libexec/PlistBuddy -c "Print :ApplicationProperties:CFBundleShortVersionString" "$ARCH/Info.plist"); B=$(/usr/libexec/PlistBuddy -c "Print :ApplicationProperties:CFBundleVersion" "$ARCH/Info.plist")
say "archive ok: $(/usr/libexec/PlistBuddy -c "Print :ApplicationProperties:CFBundleIdentifier" "$ARCH/Info.plist") $V ($B)"
[ "$V" = "1.3.0" ] && [ "$B" = "11" ] || { say "RESULT: version is $V ($B), expected 1.3.0 (11); not uploading"; exit 1; }
cat > "$OUT/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>teamID</key><string>NJSV78Z9WY</string>
<key>signingStyle</key><string>automatic</string>
<key>uploadSymbols</key><true/>
</dict></plist>
PLIST
say "uploading..."
if xcodebuild -exportArchive -archivePath "$ARCH" -exportOptionsPlist "$OUT/ExportOptions.plist" -exportPath "$OUT/export" -allowProvisioningUpdates >> "$LOG" 2>&1; then
  say "RESULT: UPLOADED 1.3.0 (11)"
else
  grep -iE "error" "$LOG" | tail -6; say "RESULT: upload failed"
fi
