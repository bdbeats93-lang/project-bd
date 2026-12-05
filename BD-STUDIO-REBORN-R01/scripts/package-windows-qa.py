#!/usr/bin/env python3
"""Build a local, unsigned Windows x64 QA installer. Does not publish."""
import argparse, hashlib, json, os, shutil, stat, struct, subprocess, tempfile, zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
APP_EXE = "BD STUDIO QA.exe"
UNINSTALL_KEY = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\BDSTUDIO-QA"
ELECTRON_WINDOWS = "electron-v33.4.11-win32-x64.zip"

def sha256(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def prepare(zip_path, official_checksums, app):
    if zip_path.name != ELECTRON_WINDOWS:
        raise ValueError(f"Use {ELECTRON_WINDOWS}")
    candidates = [parts[0] for line in official_checksums.read_text().splitlines()
                  if len(parts := line.strip().split()) == 2 and parts[1].lstrip("*") == zip_path.name]
    if len(candidates) != 1 or sha256(zip_path) != candidates[0].lower():
        raise ValueError("Electron ZIP SHA-256 did not match the official release list")
    with zipfile.ZipFile(zip_path) as source:
        for entry in source.infolist():
            location = PurePosixPath(entry.filename)
            if (location.is_absolute() or ".." in location.parts or "\\" in entry.filename
                    or ":" in entry.filename or stat.S_ISLNK(entry.external_attr >> 16)):
                raise ValueError("Unsafe path in Electron ZIP")
        source.extractall(app)
    exe = app / "electron.exe"
    with exe.open("rb") as stream:
        if stream.read(2) != b"MZ":
            raise ValueError("Electron ZIP contains no Windows executable")
        stream.seek(60)
        stream.seek(struct.unpack("<I", stream.read(4))[0])
        if stream.read(6) != b"PE\x00\x00\x64\x86":
            raise ValueError("Electron executable is not Windows AMD64")
    exe.rename(app / APP_EXE)
    shutil.copy2(ROOT / "scripts" / "setup-vst3.cmd", app / "setup-vst3.cmd")
    resources = app / "resources"
    (resources / "default_app.asar").unlink(missing_ok=True)
    package = resources / "app"
    package.mkdir()
    shutil.copytree(ROOT / "dist", package / "dist")
    shutil.copytree(ROOT / "electron", package / "electron",
                    ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    (package / "src").mkdir()
    shutil.copy2(ROOT / "src" / "external-instruments.json", package / "src")
    project = json.loads((ROOT / "package.json").read_text())
    (package / "package.json").write_text(json.dumps({
        "name": "bd-studio-windows-qa", "productName": "BD STUDIO QA",
        "version": project["version"], "main": "electron/main.cjs", "private": True
    }), encoding="utf-8")
    if len(project["version"].split(".")) != 3 or not all(p.isdecimal() for p in project["version"].split(".")):
        raise ValueError("Expected semver x.y.z")
    return project["version"]

def quote(text):
    if any(ch in text for ch in "\r\n\x00"):
        raise ValueError("Invalid installer path")
    return '"' + text.replace("$", "$$").replace('"', '$\\"') + '"'

def script(app, output, version, icon):
    files = sorted(x for x in app.rglob("*") if x.is_file())
    dirs = sorted((x for x in app.rglob("*") if x.is_dir()), key=lambda x: -len(x.parts))
    if icon:
        shutil.copy2(icon, app / "BD STUDIO QA.ico")
        files.append(app / "BD STUDIO QA.ico")
    icon_line = f"Icon {quote(str(icon))}\nUninstallIcon {quote(str(icon))}\n" if icon else ""
    relative = lambda file: "\\".join(file.relative_to(app).parts)
    remove_files = "\n".join(f'Delete "$INSTDIR\\{relative(x)}"' for x in files)
    remove_dirs = "\n".join(f'RMDir "$INSTDIR\\{relative(x)}"' for x in dirs)
    shortcut_icon = r'"$INSTDIR\BD STUDIO QA.ico"' if icon else f'"$INSTDIR\\{APP_EXE}"'
    return fr'''
Unicode true
!include "x64.nsh"
Name "BD STUDIO QA (teste local)"
OutFile {quote(str(output))}
InstallDir "$LOCALAPPDATA\Programs\BD STUDIO QA"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "{version}.0"
VIAddVersionKey "ProductName" "BD STUDIO QA"
VIAddVersionKey "CompanyName" "BD Audio Lab"
VIAddVersionKey "FileDescription" "BD STUDIO Windows x64 local test installer"
VIAddVersionKey "FileVersion" "{version}"
VIAddVersionKey "LegalCopyright" "BD Audio Lab"
{icon_line}
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Function .onInit
 ATDOLLAR{{IfNot}} ATDOLLAR{{RunningX64}}
  MessageBox MB_ICONSTOP "Este instalador de teste requer Windows com suporte a apps x64." /SD IDOK
  SetErrorLevel 1
  Abort
 ATDOLLAR{{EndIf}}
 SetShellVarContext current
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\BD STUDIO QA"
FunctionEnd

Function un.onInit
 SetShellVarContext current
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\BD STUDIO QA"
FunctionEnd

Section "BD STUDIO QA"
 SetOutPath "$INSTDIR"
 File /r {quote(str(app / "*"))}
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\BD STUDIO QA.lnk" "$INSTDIR\{APP_EXE}" "" {shortcut_icon}
 CreateShortcut "$SMPROGRAMS\BD STUDIO QA - Motor VST3.lnk" "$INSTDIR\setup-vst3.cmd"
 WriteRegStr HKCU "{UNINSTALL_KEY}" "DisplayName" "BD STUDIO QA (teste local)"
 WriteRegStr HKCU "{UNINSTALL_KEY}" "DisplayVersion" "{version}"
 WriteRegStr HKCU "{UNINSTALL_KEY}" "Publisher" "BD Audio Lab"
 WriteRegStr HKCU "{UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
 WriteRegStr HKCU "{UNINSTALL_KEY}" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
 WriteRegStr HKCU "{UNINSTALL_KEY}" "QuietUninstallString" '$\"$INSTDIR\Uninstall.exe$\" /S'
 WriteRegDWORD HKCU "{UNINSTALL_KEY}" "NoModify" 1
 WriteRegDWORD HKCU "{UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
 Delete "$SMPROGRAMS\BD STUDIO QA.lnk"
 Delete "$SMPROGRAMS\BD STUDIO QA - Motor VST3.lnk"
 {remove_files}
 Delete "$INSTDIR\Uninstall.exe"
 {remove_dirs}
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "{UNINSTALL_KEY}"
SectionEnd
'''.replace("ATDOLLAR", "$")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--electron-zip", type=Path, required=True)
    parser.add_argument("--checksums", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--makensis", default="makensis")
    parser.add_argument("--icon", type=Path)
    args = parser.parse_args()
    output = args.output.resolve()
    if output.suffix.lower() != ".exe" or output.exists():
        raise ValueError("Choose a new .exe path")
    output.parent.mkdir(parents=True, exist_ok=True)
    if not (ROOT / "dist" / "index.html").is_file():
        raise ValueError("Run npm ci and npm run build first")
    with tempfile.TemporaryDirectory(prefix="bd-windows-stage-", dir=output.parent) as temp:
        stage = Path(temp)
        app = stage / "payload"
        version = prepare(args.electron_zip.resolve(), args.checksums.resolve(), app)
        source = stage / "setup.nsi"
        target = stage / "setup.exe"
        source.write_text(script(app, target, version, args.icon.resolve() if args.icon else None), encoding="utf-8")
        subprocess.run([args.makensis, "/V3" if os.name == "nt" else "-V3", str(source)], check=True)
        if not target.is_file() or target.stat().st_size < 1024:
            raise RuntimeError("Installer output missing")
        target.replace(output)
    print(f"{sha256(output)}  {output.name} ({output.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
