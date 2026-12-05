# Desktop QA builds

The Windows x64 test package is unsigned and must not be marketed as a release. It installs per user, without administrator rights, to a QA-only directory and adds a Start Menu shortcut. Uninstall removes only known package files and leaves user projects and data in place. It does not register project file associations.

Use Python 3.11+, NSIS 3, Node 22, and the official Electron 33.4.11 Windows x64 ZIP and release checksum list. Build the renderer with `npm ci` and `npm run build`, then run:

```text
python scripts/package-windows-qa.py --electron-zip PATH/electron-v33.4.11-win32-x64.zip --checksums PATH/SHASUMS256.txt --output PATH/Setup.exe
```

The installer intentionally does not contain Python/Pedalboard, external VST3 binaries, or sample libraries. To test VST3 on Windows use a supported Windows x64 Python interpreter with Pedalboard installed, select it via `BD_STUDIO_PYTHON`, and install the compatible plug-ins separately. Build and install smoke tests do not establish native VST3 audio compatibility.

The Mac disk image created in QA is signed locally, without notarization. Public Mac delivery requires an authorized Developer ID Application identity and notarization. Keep both QA packages separate from the public deployment.
