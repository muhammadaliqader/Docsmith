package com.qader.docsmith;

import android.app.Activity;
import android.webkit.WebView;

import com.google.mlkit.genai.common.DownloadCallback;
import com.google.mlkit.genai.common.FeatureStatus;
import com.google.mlkit.genai.common.GenAiException;
import com.google.mlkit.genai.prompt.Candidate;
import com.google.mlkit.genai.prompt.GenerateContentRequest;
import com.google.mlkit.genai.prompt.GenerateContentResponse;
import com.google.mlkit.genai.prompt.Generation;
import com.google.mlkit.genai.prompt.TextPart;
import com.google.mlkit.genai.prompt.java.GenerativeModelFutures;

import org.json.JSONObject;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The on-device assistant: Gemini Nano, run by the phone itself (Android AICore).
 * The app has no internet permission, so prompts and documents cannot leave the phone from here.
 * On phones without Gemini Nano every call reports "not available" and the page falls back to search.
 */
class Assistant {
    private final Activity activity;
    private final WebView web;
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private GenerativeModelFutures model;
    private boolean broken;

    Assistant(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    private synchronized GenerativeModelFutures model() {
        if (model == null && !broken) {
            try {
                model = GenerativeModelFutures.from(Generation.INSTANCE.getClient());
            } catch (Throwable t) {
                broken = true;
            }
        }
        return model;
    }

    private void js(final String code) {
        activity.runOnUiThread(() -> {
            try {
                web.evaluateJavascript(code, null);
            } catch (Throwable ignored) {
            }
        });
    }

    /** 0 not available, 1 can be downloaded, 2 downloading, 3 ready. */
    void status() {
        work.execute(() -> {
            int code = 0;
            try {
                GenerativeModelFutures m = model();
                if (m != null) {
                    int st = m.checkStatus().get();
                    if (st == FeatureStatus.AVAILABLE) code = 3;
                    else if (st == FeatureStatus.DOWNLOADING) code = 2;
                    else if (st == FeatureStatus.DOWNLOADABLE) code = 1;
                }
            } catch (Throwable ignored) {
            }
            js("window.__dsAI&&__dsAI.status(" + code + ")");
        });
    }

    void download() {
        work.execute(() -> {
            try {
                GenerativeModelFutures m = model();
                if (m == null) {
                    js("window.__dsAI&&__dsAI.dl('fail','This phone does not have the on-device model.')");
                    return;
                }
                m.download(new DownloadCallback() {
                    @Override
                    public void onDownloadStarted(long bytesToDownload) {
                        js("window.__dsAI&&__dsAI.dl('start'," + bytesToDownload + ")");
                    }

                    @Override
                    public void onDownloadProgress(long totalBytesDownloaded) {
                        js("window.__dsAI&&__dsAI.dl('progress'," + totalBytesDownloaded + ")");
                    }

                    @Override
                    public void onDownloadCompleted() {
                        js("window.__dsAI&&__dsAI.dl('done')");
                    }

                    @Override
                    public void onDownloadFailed(GenAiException e) {
                        js("window.__dsAI&&__dsAI.dl('fail'," + JSONObject.quote(friendly(e)) + ")");
                    }
                });
            } catch (Throwable t) {
                js("window.__dsAI&&__dsAI.dl('fail'," + JSONObject.quote(friendly(t)) + ")");
            }
        });
    }

    void generate(final String id, final String prompt, final float temperature, final int maxTokens) {
        work.execute(() -> {
            try {
                GenerativeModelFutures m = model();
                if (m == null) throw new IllegalStateException("The on-device model is not available on this phone.");
                GenerateContentRequest.Builder b = new GenerateContentRequest.Builder(new TextPart(prompt));
                b.setTemperature(temperature);
                b.setTopK(16);
                if (maxTokens > 0) b.setMaxOutputTokens(maxTokens);
                GenerateContentResponse r = m.generateContent(b.build()).get();
                StringBuilder out = new StringBuilder();
                List<Candidate> list = r.getCandidates();
                if (list != null && !list.isEmpty() && list.get(0).getText() != null) out.append(list.get(0).getText());
                if (out.length() == 0) throw new IllegalStateException("The assistant gave no answer.");
                js("window.__dsAI&&__dsAI.done(" + JSONObject.quote(id) + "," + JSONObject.quote(out.toString()) + ")");
            } catch (Throwable t) {
                js("window.__dsAI&&__dsAI.fail(" + JSONObject.quote(id) + "," + JSONObject.quote(friendly(t)) + ")");
            }
        });
    }

    private static String friendly(Throwable t) {
        Throwable c = t.getCause() != null ? t.getCause() : t;
        String m = c.getMessage();
        if (m == null) return "The on-device assistant could not finish.";
        String low = m.toLowerCase();
        if (low.contains("quota") || low.contains("busy")) return "The phone's assistant is busy. Wait a moment and try again.";
        if (low.contains("background")) return "Keep the app open while the assistant is working.";
        return "The on-device assistant could not finish.";
    }

    void close() {
        work.shutdownNow();
    }
}
