# Docsmith

A free PDF editor for Android: read, edit, sign, scan, organise and convert PDFs, Word and PowerPoint files, with an on-device assistant.

Developed by **Muhammad Ali Abdul Qader**.

## Install

Download `Docsmith.apk` from the [latest release](../../releases/latest) and open it on your phone. To update, install the new APK over the old one; your files stay.

## How it is built

- `web/` holds the app's pages (plain HTML, CSS and JavaScript).
- `app/` is the Android shell that shows them and adds saving, sharing, backups, the update check and the on-device assistant.
- `release/Docsmith.apk` is the signed app. Every push to `main` puts it on the release page, which is where the app looks for updates.

The signing key is not in this repository.
