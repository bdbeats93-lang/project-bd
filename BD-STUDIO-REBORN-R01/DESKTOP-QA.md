# Desktop QA builds

The Windows x64 test package is unsigned and must not be marketed as a release. It installs per user, without administrator rights, to a QA-only directory and adds a Start Menu shortcut. Uninstall removes only known package files and leaves user projects and data in place. It does not register project file associations.

Use Python 3.11+, NSIS 3, Node 22, and the official Electron 33.4.11 Windows x64 ZIP and release checksum list. Build the renderer with `npm ci` and `npm run build`, then run:

```text
python scripts/package-windows-qa.py --electron-zip PATH/electron-v33.4.11-win32-x64.zip --checksums PATH/SHASUMS256.txt --output PATH/Setup.exe
```

The installer does not bundle Python, Pedalboard, external plug-ins or sound libraries. Use the optional **BD STUDIO QA - Motor VST3** shortcut in the Windows Start Menu to download the pinned x64 runtime directly from Python.org and PyPI. It validates each SHA-256, installs under the current user's local app data and does not change PATH or install plug-ins. Re-running verifies an existing installation. BD STUDIO selects it automatically; advanced users can still override it explicitly via `BD_STUDIO_PYTHON`. External plug-ins are installed separately. Removing the app keeps the per-user runtime and user files.

The Mac disk image created in QA is signed locally, without notarization. Public Mac delivery requires an authorized Developer ID Application identity and notarization. Keep both QA packages separate from the public deployment.
