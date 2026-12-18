package com.picknote.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/**
 * 拾光笔记 Android 客户端（WebView 容器）
 * ------------------------------------------------------------
 * 说明：本项目为 uni-app（Vue2）工程，App 端采用系统 WebView 加载打包在 assets/www 下的
 * 同一份 H5 生产构建产物，REST 与 WebSocket 都指向用户配置的 Node 后端；
 * 不依赖 AndroidX / Gradle，可用 build-tools 命令行直接构建安装包。
 */
public class MainActivity extends Activity implements View.OnClickListener {
    private static final String PREFS = "picknote_app";
    private static final String KEY_API = "api_base";
    private static final String DEFAULT_API = "http://10.0.2.2:3000"; // Android 模拟器访问宿主机
    private static final int ID_CONNECT = 1001;
    private static final int ID_RESET = 1002;

    private SharedPreferences prefs;
    private WebView webView;
    private boolean webShowing = false;
    private EditText apiInput;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        String saved = prefs.getString(KEY_API, "");
        if (saved.isEmpty()) {
            showSetup(saved);
        } else {
            showWeb(saved);
        }
    }

    private void showSetup(String current) {
        webShowing = false;
        setTitle("拾光笔记 · 服务器设置");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(24), dp(32), dp(24), dp(24));
        root.setBackgroundColor(Color.rgb(244, 246, 251));

        TextView title = new TextView(this);
        title.setText("拾光笔记 PickNote");
        title.setTextColor(Color.rgb(29, 35, 51));
        title.setTextSize(24);
        title.setGravity(Gravity.CENTER_HORIZONTAL);
        root.addView(title);

        TextView desc = new TextView(this);
        desc.setText("同一套源码的 H5 构建产物已内置在本 App 中，只需填写后端服务地址：\n\n"
                + "· Android 模拟器访问本机后端：http://10.0.2.2:3000\n"
                + "· 真机请填写电脑局域网地址，例如 http://192.168.1.8:3000（手机与电脑同一 Wi-Fi）\n"
                + "· 后端需先执行 npm start，地址可随时在右上角菜单“服务器设置”修改");
        desc.setTextColor(Color.rgb(91, 100, 120));
        desc.setTextSize(14);
        desc.setLineSpacing(dp(3), 1f);
        LinearLayout.LayoutParams descLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        descLp.topMargin = dp(18);
        root.addView(desc, descLp);

        apiInput = new EditText(this);
        apiInput.setSingleLine(true);
        apiInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        apiInput.setImeOptions(EditorInfo.IME_ACTION_GO);
        apiInput.setHint(DEFAULT_API);
        apiInput.setText(current == null || current.isEmpty() ? DEFAULT_API : current);
        apiInput.setSelectAllOnFocus(true);
        LinearLayout.LayoutParams inputLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        inputLp.topMargin = dp(24);
        root.addView(apiInput, inputLp);

        Button connect = new Button(this);
        connect.setId(ID_CONNECT);
        connect.setText("连接并开始使用");
        connect.setAllCaps(false);
        connect.setTextSize(16);
        connect.setOnClickListener(this);
        LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(52));
        btnLp.topMargin = dp(22);
        root.addView(connect, btnLp);

        Button reset = new Button(this);
        reset.setId(ID_RESET);
        reset.setText("恢复默认（模拟器 10.0.2.2）");
        reset.setAllCaps(false);
        reset.setOnClickListener(this);
        root.addView(reset, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        setContentView(root);
    }

    @Override
    public void onClick(View v) {
        if (v.getId() == ID_CONNECT) {
            String api = normalizeApi(apiInput.getText().toString());
            if (api == null) {
                Toast.makeText(this, "请输入 http:// 或 https:// 开头的后端地址", Toast.LENGTH_SHORT).show();
                return;
            }
            prefs.edit().putString(KEY_API, api).apply();
            showWeb(api);
        } else if (v.getId() == ID_RESET) {
            apiInput.setText(DEFAULT_API);
        }
    }

    private String normalizeApi(String raw) {
        String s = raw == null ? "" : raw.trim();
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        if (!s.startsWith("http://") && !s.startsWith("https://")) return null;
        if (s.length() < 12) return null;
        return s;
    }

    private void ensureWebView() {
        if (webView != null) return;
        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        webView.setBackgroundColor(Color.rgb(244, 246, 251));
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new AssetWebViewClient(this));
    }

    void showWeb(String api) {
        ensureWebView();
        webShowing = true;
        setTitle("拾光笔记");
        setContentView(webView);
        String url = "http://appassets.local/index.html?api=" + Uri.encode(api);
        webView.loadUrl(url);
    }

    @Override
    public void onBackPressed() {
        if (webShowing && webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        if (webShowing && prefs.getString(KEY_API, "").isEmpty()) {
            showSetup("");
            return;
        }
        super.onBackPressed();
    }

    @Override
    public boolean onCreateOptionsMenu(Menu menu) {
        menu.add(0, 1, 0, "服务器设置");
        menu.add(0, 2, 1, "刷新");
        menu.add(0, 3, 2, "关于");
        return true;
    }

    @Override
    public boolean onOptionsItemSelected(MenuItem item) {
        if (item.getItemId() == 1) {
            showSetup(prefs.getString(KEY_API, ""));
            return true;
        }
        if (item.getItemId() == 2) {
            if (webShowing && webView != null) webView.reload();
            return true;
        }
        if (item.getItemId() == 3) {
            new AlertDialog.Builder(this)
                    .setTitle("拾光笔记 v1.0.0")
                    .setMessage("Android 客户端：内置同一份 uni-app H5 生产构建产物（WebView 容器），"
                            + "通过 HTTP + WebSocket 与 Node.js/Express 后端实时同步；数据按账号隔离，仅本人可见。")
                    .setPositiveButton("知道了", null)
                    .show();
            return true;
        }
        return super.onOptionsItemSelected(item);
    }

    private int dp(int value) {
        float density = getResources().getDisplayMetrics().density;
        return Math.round(value * density);
    }
}
