package com.fengbro.appwrite;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final Uri HOME = Uri.parse("https://fengbroaiappwrite.vercel.app/");
    private static final int PICK = 1, SAVE = 2, MEDIA = 3;
    private WebView site;
    private ValueCallback<Uri[]> picker;
    private PermissionRequest mediaRequest;
    private byte[] export;
    private String downloadUrl;
    private WebMessagePort exportPort;
    private String exportScript;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout container = new FrameLayout(this);
        container.setBackgroundColor(0xff182b36);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            container.setOnApplyWindowInsetsListener((view, insets) -> {
                var edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        site = new WebView(this);
        site.getSettings().setJavaScriptEnabled(true);
        site.getSettings().setDomStorageEnabled(true);
        site.getSettings().setAllowFileAccess(false);
        site.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        site.setWebViewClient(new Navigation());
        site.setWebChromeClient(new Chrome());
        site.setDownloadListener((url, agent, disposition, mime, length) -> {
            if (url.startsWith("https://")) {
                saveAs(URLUtil.guessFileName(url, disposition, mime), mime, null, url);
            }
        });
        container.addView(site);
        setContentView(container);
        try (BufferedReader source = new BufferedReader(new InputStreamReader(
                getAssets().open("export.js"), StandardCharsets.UTF_8))) {
            StringBuilder script = new StringBuilder();
            String line;
            while ((line = source.readLine()) != null) script.append(line).append('\n');
            exportScript = script.toString();
        } catch (IOException e) { message("無法載入檔案匯出功能。"); }
        site.loadUrl(HOME.toString());
    }

    private boolean trusted(Uri url) {
        return "https".equals(url.getScheme()) && HOME.getHost().equals(url.getHost())
            && (url.getPort() == -1 || url.getPort() == 443);
    }

    private final class Navigation extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!request.isForMainFrame() || trusted(url) || "blob".equals(url.getScheme())) return false;
            if (java.util.Arrays.asList("https", "http", "mailto", "tel").contains(url.getScheme())) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
                catch (ActivityNotFoundException e) { message("找不到可開啟連結的應用程式。"); }
            }
            return true;
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) offerRetry(request);
        }

        @Override public void onReceivedHttpError(WebView view, WebResourceRequest request,
                                                  WebResourceResponse response) {
            int status = response.getStatusCode();
            if (request.isForMainFrame() && status >= 502 && status <= 504) offerRetry(request);
        }

        private void offerRetry(WebResourceRequest request) {
            if (isFinishing() || isDestroyed()) return;
            Uri failed = request.getUrl();
            String target = trusted(failed) && "GET".equals(request.getMethod())
                ? failed.toString() : HOME.toString();
            new AlertDialog.Builder(MainActivity.this).setTitle("無法載入鋒兄 AI")
                .setMessage("請檢查網路連線後重試。")
                .setPositiveButton("重試", (dialog, which) -> site.loadUrl(target))
                .setNegativeButton("取消", null).show();
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (exportScript == null || !trusted(Uri.parse(url))) return;
            // Browser-generated CSV and ZIP exports use a blob URL local to this page.
            if (exportPort != null) exportPort.close();
            WebMessagePort[] channel = site.createWebMessageChannel();
            exportPort = channel[0];
            exportPort.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                @Override public void onMessage(WebMessagePort port, WebMessage event) {
                    try {
                        JSONObject file = new JSONObject(event.getData());
                        byte[] bytes = Base64.decode(file.getString("data"), Base64.DEFAULT);
                        saveAs(file.getString("name"), file.getString("type"), bytes, null);
                    } catch (Exception e) { message("無法匯出檔案，請重試。"); }
                }
            });
            view.evaluateJavascript(exportScript, ignored -> {
                if (exportPort == channel[0]) {
                    view.postWebMessage(new WebMessage("fengbro-export", new WebMessagePort[]{channel[1]}), HOME);
                }
            });
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
            if (picker != null) picker.onReceiveValue(null);
            picker = result;
            Intent intent = params.createIntent();
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try { startActivityForResult(intent, PICK); }
            catch (ActivityNotFoundException e) {
                picker.onReceiveValue(null);
                picker = null;
                message("找不到檔案選擇器。");
            }
            return true;
        }

        @Override public void onPermissionRequest(PermissionRequest request) {
            if (!trusted(request.getOrigin()) || mediaRequest != null) { request.deny(); return; }
            List<String> permissions = new ArrayList<>();
            for (String resource : request.getResources()) {
                if (resource.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) permissions.add(Manifest.permission.RECORD_AUDIO);
                else if (resource.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) permissions.add(Manifest.permission.CAMERA);
                else { request.deny(); return; }
            }
            mediaRequest = request;
            requestPermissions(permissions.toArray(new String[0]), MEDIA);
        }

        @Override public void onPermissionRequestCanceled(PermissionRequest request) {
            if (request == mediaRequest) mediaRequest = null;
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != MEDIA || mediaRequest == null) return;
        boolean allowed = results.length > 0;
        for (int result : results) allowed &= result == PackageManager.PERMISSION_GRANTED;
        if (allowed) mediaRequest.grant(mediaRequest.getResources());
        else mediaRequest.deny();
        mediaRequest = null;
    }

    private void saveAs(String name, String mime, byte[] data, String url) {
        if (export != null || downloadUrl != null) return;
        export = data;
        downloadUrl = url;
        Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime.split(";")[0])
            .putExtra(Intent.EXTRA_TITLE, name);
        try { startActivityForResult(save, SAVE); }
        catch (ActivityNotFoundException e) {
            export = null;
            downloadUrl = null;
            message("找不到檔案儲存位置。");
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PICK && picker != null) {
            if (result == RESULT_OK && data != null && data.getClipData() != null) {
                Uri[] files = new Uri[data.getClipData().getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = data.getClipData().getItemAt(i).getUri();
                picker.onReceiveValue(files);
            } else picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            picker = null;
        }
        if (code != SAVE) return;
        byte[] bytes = export;
        String url = downloadUrl;
        export = null;
        downloadUrl = null;
        if (result != RESULT_OK || data == null || data.getData() == null || (bytes == null && url == null)) return;
        new Thread(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                if (out == null) throw new IOException();
                if (bytes != null) out.write(bytes);
                else try (InputStream stream = new URL(url).openStream()) {
                    byte[] buffer = new byte[32768];
                    int size;
                    while ((size = stream.read(buffer)) != -1) out.write(buffer, 0, size);
                }
            } catch (IOException | SecurityException e) { runOnUiThread(() -> message("儲存失敗，請重試。")); }
        }).start();
    }

    private void message(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    @Override public void onBackPressed() {
        if (site.canGoBack()) site.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (exportPort != null) exportPort.close();
        site.destroy();
        super.onDestroy();
    }
}
