package com.qader.docsmith;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

/**
 * Docsmith. Developed by Muhammad Ali Abdul Qader.
 * One screen: the Docsmith pages run inside a web view, served from inside the app.
 * This class gives those pages what a web page cannot do alone: choosing files, saving to
 * Downloads, sharing, the Back button, files sent from other apps, and the on-device assistant.
 */
public class MainActivity extends Activity {
    private static final int REQ_FILE = 2;
    private static final int REQ_BACKUP = 3;
    private final Map<String, InputStream> reads = new HashMap<>();
    private static final String RELEASE_API = "https://api.github.com/repos/muhammadaliqader/docsmith/releases/latest";
    private static final String HOME = "https://appassets.androidplatform.net/assets/index.html";
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private boolean pageReady;
    private final ArrayList<String> pending = new ArrayList<>();
    private final Map<String, Object[]> saves = new HashMap<>();
    private Assistant assistant;
    private int incomingCount;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#F2F1ED"));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportZoom(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        File incoming = new File(getCacheDir(), "incoming");
        incoming.mkdirs();
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .addPathHandler("/incoming/", new WebViewAssetLoader.InternalStoragePathHandler(this, incoming))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String scheme = u.getScheme();
                // The pages may only load what is inside the app. They can never reach the internet,
                // so a document cannot leave the phone through them. Only the update check below goes online.
                if (("http".equals(scheme) || "https".equals(scheme)) && !"appassets.androidplatform.net".equals(u.getHost())) {
                    return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
                }
                return loader.shouldInterceptRequest(u);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                // A link inside a document: hand it to the phone's browser instead of loading it here.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception ignored) {
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                String[] types = cleanTypes(params.getAcceptTypes());
                if (types.length == 1) {
                    i.setType(types[0]);
                } else {
                    i.setType("*/*");
                    if (types.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
                }
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, "Choose a file"), REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    cb.onReceiveValue(null);
                }
                return true;
            }
        });
        assistant = new Assistant(this, web);
        web.addJavascriptInterface(new Bridge(), "DocsmithNative");
        stash(getIntent());
        if (savedInstanceState == null) web.loadUrl(HOME);
        else web.restoreState(savedInstanceState);
    }

    /** The page lists file endings (".pdf") and MIME types; the phone's picker understands MIME types only. */
    private static String[] cleanTypes(String[] in) {
        ArrayList<String> out = new ArrayList<>();
        if (in != null) for (String raw : in) {
            if (raw == null) continue;
            for (String t : raw.split(",")) {
                t = t.trim().toLowerCase();
                if (t.isEmpty()) continue;
                if (t.equals(".pdf")) t = "application/pdf";
                else if (t.equals(".docx")) t = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
                else if (t.equals(".pptx")) t = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
                else if (t.equals(".zip")) t = "application/zip";
                else if (t.equals(".png") || t.equals(".jpg") || t.equals(".jpeg") || t.equals(".webp")) t = "image/*";
                if (t.contains("/") && !out.contains(t)) out.add(t);
            }
        }
        return out.toArray(new String[0]);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        stash(intent);
        deliver();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_BACKUP) {
            String picked = "";
            if (res == RESULT_OK && data != null && data.getData() != null) {
                Uri u = data.getData();
                try {
                    getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                } catch (Exception ignored) {
                }
                picked = u.toString();
                prefs().edit().putString("backupUri", picked).apply();
            }
            js("window.nativeBackupTarget&&window.nativeBackupTarget(" + JSONObject.quote(picked) + ")");
            return;
        }
        if (req != REQ_FILE || fileCallback == null) return;
        Uri[] out = null;
        if (res == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                out = new Uri[clip.getItemCount()];
                for (int n = 0; n < out.length; n++) out[n] = clip.getItemAt(n).getUri();
            } else if (data.getData() != null) {
                out = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(out);
        fileCallback = null;
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("docsmith", MODE_PRIVATE);
    }

    private void js(final String code) {
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    private int installedCode() {
        try {
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
            return (int) (Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode);
        } catch (Exception e) {
            return 0;
        }
    }

    /** Back closes whatever is open in the page first; only from the home screen does it leave the app. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (!pageReady) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript("(function(){try{return !!(window.nativeBack&&window.nativeBack())}catch(e){return false}})()", v -> {
            if (!"true".equals(v)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onDestroy() {
        if (assistant != null) assistant.close();
        super.onDestroy();
    }

    /** A file opened or shared from another app is copied into the app's own cache, then handed to the page. */
    private void stash(Intent intent) {
        if (intent == null) return;
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(intent.getAction())) uri = intent.getData();
        else if (Intent.ACTION_SEND.equals(intent.getAction())) uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (uri == null) return;
        try {
            String name = null, mime = getContentResolver().getType(uri);
            try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int k = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (k >= 0) name = c.getString(k);
                }
            } catch (Exception ignored) {
            }
            if (name == null || name.isEmpty()) name = uri.getLastPathSegment();
            if (name == null || name.isEmpty()) name = "Document.pdf";
            name = name.replaceAll("[\\\\/:*?\"<>|]", " ").trim();
            if (mime == null) mime = intent.getType();
            if (mime == null) mime = "application/pdf";
            File dir = new File(getCacheDir(), "incoming");
            dir.mkdirs();
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600_000L) f.delete();
            String stored = "in" + System.currentTimeMillis() + "_" + (incomingCount++);
            try (InputStream in = getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(new File(dir, stored))) {
                if (in == null) throw new java.io.IOException("empty");
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            pending.add("window.nativeIncoming&&window.nativeIncoming(" + JSONObject.quote("https://appassets.androidplatform.net/incoming/" + stored) + "," + JSONObject.quote(name) + "," + JSONObject.quote(mime) + ")");
        } catch (Exception e) {
            Toast.makeText(this, "That file could not be opened", Toast.LENGTH_LONG).show();
        }
        intent.setAction(Intent.ACTION_MAIN);
        intent.setData(null);
        intent.removeExtra(Intent.EXTRA_STREAM);
    }

    private void deliver() {
        if (!pageReady) return;
        while (!pending.isEmpty()) web.evaluateJavascript(pending.remove(0), null);
    }

    /** What the page may ask the phone to do. */
    private class Bridge {
        @JavascriptInterface
        public void ready() {
            runOnUiThread(() -> {
                pageReady = true;
                deliver();
            });
        }

        @JavascriptInterface
        public String version() {
            try {
                PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
                return p.versionName;
            } catch (Exception e) {
                return "1";
            }
        }

        @JavascriptInterface
        public int versionCode() {
            return installedCode();
        }

        /** Asks GitHub which version is the newest. Sends nothing about the phone or its files. */
        @JavascriptInterface
        public void checkUpdate() {
            new Thread(() -> {
                int latest = -1;
                String url = "";
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(RELEASE_API).openConnection();
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(8000);
                    c.setRequestProperty("Accept", "application/vnd.github+json");
                    c.setRequestProperty("User-Agent", "Docsmith");
                    if (c.getResponseCode() == 200) {
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        try (InputStream in = c.getInputStream()) {
                            byte[] buf = new byte[8192];
                            int n;
                            while ((n = in.read(buf)) > 0 && bo.size() < 400000) bo.write(buf, 0, n);
                        }
                        JSONObject o = new JSONObject(bo.toString("UTF-8"));
                        java.util.regex.Matcher m = java.util.regex.Pattern.compile("1\\.(\\d+)").matcher(o.optString("name", ""));
                        if (m.find()) latest = Integer.parseInt(m.group(1));
                        org.json.JSONArray assets = o.optJSONArray("assets");
                        if (assets != null && assets.length() > 0) url = assets.getJSONObject(0).optString("browser_download_url", "");
                    } else if (c.getResponseCode() == 404) {
                        latest = 0;
                    }
                } catch (Exception ignored) {
                } finally {
                    if (c != null) c.disconnect();
                }
                js("window.nativeUpdate&&window.nativeUpdate(" + latest + "," + installedCode() + "," + JSONObject.quote(url) + ")");
            }).start();
        }

        /** Lets the user choose where the backup file lives, for example a folder in Google Drive. */
        @JavascriptInterface
        public void pickBackupTarget(final String name) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("application/zip");
                    i.putExtra(Intent.EXTRA_TITLE, name);
                    startActivityForResult(i, REQ_BACKUP);
                } catch (Exception e) {
                    js("window.nativeBackupTarget&&window.nativeBackupTarget('')");
                }
            });
        }

        /** Lets the user point at a backup file that already exists, such as one made on another device. */
        @JavascriptInterface
        public void pickExistingTarget() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/x-zip-compressed", "application/octet-stream"});
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    startActivityForResult(i, REQ_BACKUP);
                } catch (Exception e) {
                    js("window.nativeBackupTarget&&window.nativeBackupTarget('')");
                }
            });
        }

        /** When the backup file last changed and how big it is, to notice changes made by another device. */
        @JavascriptInterface
        public String targetInfo() {
            String u = backupTarget();
            if (u.isEmpty()) return "";
            long mod = 0, size = -1;
            try (Cursor c = getContentResolver().query(Uri.parse(u), null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int k = c.getColumnIndex(android.provider.DocumentsContract.Document.COLUMN_LAST_MODIFIED);
                    if (k >= 0 && !c.isNull(k)) mod = c.getLong(k);
                    int z = c.getColumnIndex(OpenableColumns.SIZE);
                    if (z >= 0 && !c.isNull(z)) size = c.getLong(z);
                }
            } catch (Exception e) {
                return "";
            }
            return mod + ":" + size;
        }

        @JavascriptInterface
        public String readBegin(String uri) {
            try {
                InputStream in = getContentResolver().openInputStream(Uri.parse(uri));
                if (in == null) return "";
                String id = "r" + System.nanoTime();
                synchronized (reads) {
                    reads.put(id, in);
                }
                return id;
            } catch (Exception e) {
                return "";
            }
        }

        /** The next piece of the file as base64; an empty string at the end; "!" if reading failed. */
        @JavascriptInterface
        public String readChunk(String id) {
            InputStream in;
            synchronized (reads) {
                in = reads.get(id);
            }
            if (in == null) return "!";
            try {
                byte[] buf = new byte[3 * 128 * 1024];
                int got = 0;
                while (got < buf.length) {
                    int n = in.read(buf, got, buf.length - got);
                    if (n < 0) break;
                    got += n;
                }
                if (got == 0) return "";
                return Base64.encodeToString(buf, 0, got, Base64.NO_WRAP);
            } catch (Exception e) {
                return "!";
            }
        }

        @JavascriptInterface
        public void readEnd(String id) {
            InputStream in;
            synchronized (reads) {
                in = reads.remove(id);
            }
            try {
                if (in != null) in.close();
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public String backupTarget() {
            String u = prefs().getString("backupUri", "");
            if (u.isEmpty()) return "";
            for (android.content.UriPermission p : getContentResolver().getPersistedUriPermissions()) {
                if (p.getUri().toString().equals(u) && p.isWritePermission()) return u;
            }
            return "";
        }

        @JavascriptInterface
        public String backupTargetName() {
            String u = backupTarget();
            if (u.isEmpty()) return "";
            try (Cursor c = getContentResolver().query(Uri.parse(u), null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int k = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (k >= 0) return c.getString(k);
                }
            } catch (Exception ignored) {
            }
            return "Backup file";
        }

        @JavascriptInterface
        public void forgetBackupTarget() {
            String u = prefs().getString("backupUri", "");
            prefs().edit().remove("backupUri").apply();
            try {
                if (!u.isEmpty()) getContentResolver().releasePersistableUriPermission(Uri.parse(u), Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (Exception ignored) {
            }
        }

        /** Starts writing over the chosen backup file. The pieces go through saveChunk, then saveEnd. */
        @JavascriptInterface
        public String writeBegin(String uri) {
            try {
                OutputStream out = getContentResolver().openOutputStream(Uri.parse(uri), "wt");
                if (out == null) return "";
                String id = "w" + System.nanoTime();
                synchronized (saves) {
                    saves.put(id, new Object[]{null, out});
                }
                return id;
            } catch (Exception e) {
                return "";
            }
        }

        /** Match the phone's status and navigation bars to the theme chosen in the app. */
        @JavascriptInterface
        public void bars(final String bg, final boolean dark) {
            runOnUiThread(() -> {
                try {
                    int c = Color.parseColor(bg);
                    Window w = getWindow();
                    w.setStatusBarColor(c);
                    w.setNavigationBarColor(c);
                    web.setBackgroundColor(c);
                    View d = w.getDecorView();
                    int f = d.getSystemUiVisibility();
                    int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    d.setSystemUiVisibility(dark ? (f & ~light) : (f | light));
                } catch (Exception ignored) {
                }
            });
        }

        /* Saving goes straight into Downloads/Docsmith, in pieces so large files do not run out of memory. */
        @JavascriptInterface
        public String saveBegin(String name, String mime) {
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Docsmith");
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return "";
                OutputStream out = getContentResolver().openOutputStream(uri);
                if (out == null) return "";
                String id = "s" + System.nanoTime();
                synchronized (saves) {
                    saves.put(id, new Object[]{uri, out});
                }
                return id;
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean saveChunk(String id, String base64) {
            Object[] s;
            synchronized (saves) {
                s = saves.get(id);
            }
            if (s == null) return false;
            try {
                ((OutputStream) s[1]).write(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String saveEnd(String id) {
            Object[] s;
            synchronized (saves) {
                s = saves.remove(id);
            }
            if (s == null) return "";
            try {
                ((OutputStream) s[1]).close();
                if (s[0] == null) return "ok";
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update((Uri) s[0], v, null, null);
                return s[0].toString();
            } catch (Exception e) {
                try {
                    if (s[0] != null) getContentResolver().delete((Uri) s[0], null, null);
                } catch (Exception ignored) {
                }
                return "";
            }
        }

        @JavascriptInterface
        public void share(final String uri, final String mime, final String name) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType(mime == null || mime.isEmpty() ? "*/*" : mime);
                    i.putExtra(Intent.EXTRA_STREAM, Uri.parse(uri));
                    i.putExtra(Intent.EXTRA_TITLE, name);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(i, "Share " + name));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Nothing on this phone can share that file", Toast.LENGTH_LONG).show();
                }
            });
        }

        /** Opens the app's own download page in the phone's browser. Only that one site is allowed. */
        @JavascriptInterface
        public void openLink(final String url) {
            if (url == null || !url.startsWith("https://github.com/muhammadaliqader/")) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "No browser on this phone could open the page", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void aiStatus() {
            assistant.status();
        }

        @JavascriptInterface
        public void aiDownload() {
            assistant.download();
        }

        @JavascriptInterface
        public void aiGenerate(String id, String prompt, float temperature, int maxTokens) {
            assistant.generate(id, prompt, temperature, maxTokens);
        }
    }
}
