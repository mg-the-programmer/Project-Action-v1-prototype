#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")"
destination="$HOME/Applications"
installed="$destination/Project Action.app"
mkdir -p "$destination"

if [[ -e "$installed" || -L "$installed" ]]; then
    if [[ -L "$installed" ]] || [[ "$(plutil -extract CFBundleIdentifier raw -o - "$installed/Contents/Info.plist" 2>/dev/null)" != "local.project-action.mac" ]]; then
        printf '%s\n' "Another Project Action.app already exists at $installed." >&2
        exit 1
    fi
fi

build="$(mktemp -d "$destination/.project-action-build.XXXXXX")"
trap 'rm -rf "$build"' EXIT
app="$build/Project Action.app"
extension="$app/Contents/PlugIns/ProjectActionShare.appex"
mkdir -p "$app/Contents/MacOS" "$extension/Contents/MacOS"
cp App-Info.plist "$app/Contents/Info.plist"
cp Share-Info.plist "$extension/Contents/Info.plist"

target="$(uname -m)-apple-macos13"
xcrun swiftc -swift-version 5 -target "$target" -parse-as-library -O \
    ProjectActionApp.swift -o "$app/Contents/MacOS/ProjectAction"
xcrun swiftc -swift-version 5 -target "$target" -application-extension -parse-as-library -O \
    -module-name ProjectActionShare -Xlinker -e -Xlinker _NSExtensionMain \
    ShareViewController.swift MemoUpload.swift -o "$extension/Contents/MacOS/ProjectActionShare"

codesign --force --sign - --entitlements Share.entitlements "$extension"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"

if [[ -e "$installed" ]]; then
    mv "$installed" "$build/previous.app"
fi
if ! mv "$app" "$installed"; then
    if [[ -d "$build/previous.app" ]]; then mv "$build/previous.app" "$installed"; fi
    exit 1
fi
launch_services="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
"$launch_services" -f "$installed"
if ! pluginkit -a "$installed/Contents/PlugIns/ProjectActionShare.appex" ||
    ! pluginkit -e use -i local.project-action.mac.share; then
    printf '%s\n' 'Project Action was installed. Enable its Share extension in System Settings.' >&2
fi
printf 'Installed %s\n' "$installed"
