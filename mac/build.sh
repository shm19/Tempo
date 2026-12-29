#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
out=build.noindex/Tempo.app
rm -rf build.noindex
mkdir -p $out/Contents/MacOS $out/Contents/Resources build.noindex/Tempo.iconset
swiftc -O TempoApp.swift Origin.swift Notifications.swift -o $out/Contents/MacOS/Tempo -framework AppKit -framework WebKit -framework UserNotifications
swift MakeIcon.swift build.noindex/icon-1024.png
for s in 16 32 128 256 512; do
  sips -z $s $s build.noindex/icon-1024.png --out build.noindex/Tempo.iconset/icon_${s}x${s}.png >/dev/null
  sips -z $((s * 2)) $((s * 2)) build.noindex/icon-1024.png --out build.noindex/Tempo.iconset/icon_${s}x${s}@2x.png >/dev/null
done
iconutil -c icns build.noindex/Tempo.iconset -o $out/Contents/Resources/Tempo.icns
cp Info.plist $out/Contents/Info.plist
codesign --force --deep --sign - $out
if [[ "${1:-}" == "--install" ]]; then
  mkdir -p ~/Applications
  rm -rf ~/Applications/Tempo.app
  cp -R $out ~/Applications/Tempo.app
  echo "Installed ~/Applications/Tempo.app"
fi
