#!/bin/sh
# Copies the Docsmith pages (web/) into the place the Android app loads them from.
set -e
A=app/src/main/assets
rm -rf "$A"; mkdir -p "$A"
cp -R web/index.html web/js web/lib web/fonts "$A"/
