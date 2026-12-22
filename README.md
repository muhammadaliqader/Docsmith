# Docsmith

A free PDF editor for Android: read, edit, sign, scan, organise and convert PDFs, Word and PowerPoint files, with an on-device assistant.

Developed by **Muhammad Ali Abdul Qader**.

## Install

Download `Docsmith.apk` from the [latest release](../../releases/latest) and open it on your phone. To update, install the new APK over the old one; your files stay.

## How it is built

- `web/` holds the app's pages (plain HTML, CSS and JavaScript).
- `app/` is the Android shell that shows them and adds saving, sharing and the on-device assistant.
- Every push to `main` builds a signed APK and replaces the latest release.

The signing key is not in this repository. It is stored as the repository secrets `KEYSTORE_B64` and `KEYSTORE_PASSWORD`.
