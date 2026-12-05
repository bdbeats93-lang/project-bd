# Desktop QA builds

The Windows x64 test package is unsigned and must not be marketed as a release. It installs per user, without administrator rights, to a QA-only directory and adds a Start Menu shortcut. Uninstall removes only known package files and leaves user projects and data in place. It does not register project file associations.

Use Python 3.11+, NSIS 3, Node 22, and the official Electron 33.4.11 Windows x64 ZIP and release checksum list. Build the renderer with `npm ci` and `npm run build`, then run:

```text
python scripts/package-windows-qa.py --electron-zip PATH/electron-v33.4.11-win32-x64.zip --checksums PATH/SHASUMS256.txt --output PATH/Setup.exe
```

The installer does not bundle Python, Pedalboard, external plug-ins or sound libraries. Use the optional **BD STUDIO QA - Motor VST3** shortcut in the Windows Start Menu to download the pinned x64 runtime directly from Python.org and PyPI. It validates each SHA-256, installs under the current user's local app data and does not change PATH or install plug-ins. Re-running verifies an existing installation. BD STUDIO selects it automatically; advanced users can still override it explicitly via `BD_STUDIO_PYTHON`. External plug-ins are installed separately. Removing the app keeps the per-user runtime and user files.

The Mac disk image created in QA is signed locally, without notarization. Public Mac delivery requires an authorized Developer ID Application identity and notarization. Keep both QA packages separate from the public deployment.

## macOS direct-download release gates

The Apple Silicon QA disk image is for private testing only. It is not a distributable build. Before public distribution:

1. Build on a supported Electron line and rerun desktop startup, project open/save and VST3 audio tests. The 33.4.11 QA runtime is out of security support. Do not promise Intel or older macOS compatibility without architecture-specific validation.
2. Use a valid **Developer ID Application** identity with its private key in the signing Mac’s Keychain. Use a stable production bundle identifier and preserve the `.bdstudio` document type and INFERNO icon. An ad hoc or QA identity is not a substitute.
3. Sign nested code and the app with hardened runtime and secure timestamps, using only required entitlements. Verify signatures and test the signed build, including the plugin editor, real microphone permissions, and Finder project icon.
4. Sign and submit the final disk image for notarization using Apple’s tools, staple the approved ticket, and verify it on a Mac with no local build state before delivering a public link. Never disable Gatekeeper or include third-party plugin binaries or user libraries.

References: [Apple Developer ID](https://developer.apple.com/developer-id/), [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution), [Electron release support](https://www.electronjs.org/docs/latest/tutorial/electron-timelines).
