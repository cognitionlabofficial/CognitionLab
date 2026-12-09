# Install Cognition Lab 2.0

Windows 11 (64-bit). Windows 10 works if WebView2 is up to date.

## Option 1 — setup wizard (recommended)

1. Close Cognition Lab if it is already running.
2. Download `CognitionLab2_2.0.0_x64-setup.exe` from the Releases page.
3. Double-click it and follow the wizard.
4. Open Cognition Lab from the Start menu shortcut.

The installer contains the app and `WebView2Loader.dll`. You do not need Node.js, Rust, SQLite
or any source files. When updating, install into the same folder you used last time so your
saved results stay put.

## Option 2 — portable

Download `CognitionLab2.exe` and `WebView2Loader.dll` and put both in the same folder. Run the
EXE. The folder can live anywhere, including a USB stick.

If Windows says the DLL is missing, the two files have been separated — move them back together.

## "Unknown publisher" warning

The build is not signed with a code-signing certificate, so SmartScreen may warn you. If you
downloaded it from this project's Releases page, choose **More info → Run anyway**. If you are
not sure where a copy came from, don't run it.

## WebView2

Cognition Lab renders its interface with Microsoft's WebView2 runtime. It is present on Windows
11 and on most updated Windows 10 machines. If it is missing, the setup wizard downloads it, so
that first install needs an internet connection. After that the app runs entirely offline.

## Where your results are stored

```text
%LOCALAPPDATA%\CognitionLab2\cognition_lab.db
```

A single SQLite file. Back it up by copying it; reset your progress by deleting it. Nothing is
sent off your machine.

## Verifying your download

Compare a file's SHA-256 against `SHA256SUMS.txt` in the release:

```powershell
certutil -hashfile CognitionLab2_2.0.0_x64-setup.exe SHA256
```
