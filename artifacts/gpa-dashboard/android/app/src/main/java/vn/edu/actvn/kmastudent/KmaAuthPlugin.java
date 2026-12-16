package vn.edu.actvn.kmastudent;

import android.annotation.SuppressLint;
import android.app.Dialog;
import android.content.DialogInterface;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "KmaAuth")
public class KmaAuthPlugin extends Plugin {

    private static final String KTDBCL_ORIGIN = "https://ktdbcl.actvn.edu.vn";
    private static final String KTDBCL_LOGIN_URL = KTDBCL_ORIGIN + "/dang-nhap.html";
    private static final String KTDBCL_HVSV_URL = KTDBCL_ORIGIN + "/hvsv.html";

    @SuppressLint("SetJavaScriptEnabled")
    @PluginMethod
    public void startMicrosoftLogin(PluginCall call) {
        getActivity().runOnUiThread(() -> openLoginWebView(call));
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void openLoginWebView(PluginCall call) {
        final AtomicBoolean completed = new AtomicBoolean(false);
        final AtomicBoolean triggeredMicrosoft = new AtomicBoolean(false);
        final AtomicBoolean checkedHvsv = new AtomicBoolean(false);

        final Dialog dialog = new Dialog(getActivity(), android.R.style.Theme_DeviceDefault_Light_NoActionBar);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);

        LinearLayout root = new LinearLayout(getContext());
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);
        root.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        LinearLayout topBar = new LinearLayout(getContext());
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(Color.parseColor("#FAFAFC"));
        topBar.setPadding(dp(16), dp(10), dp(16), dp(10));

        TextView title = new TextView(getContext());
        title.setText("Đăng nhập Cổng Khảo thí · KMA");
        title.setTextColor(Color.parseColor("#111827"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        title.setTypeface(null, Typeface.BOLD);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
            0,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            1f
        );
        topBar.addView(title, titleParams);

        Button closeBtn = new Button(getContext());
        closeBtn.setText("Đóng");
        closeBtn.setAllCaps(false);
        closeBtn.setTextColor(Color.parseColor("#E11D48"));
        closeBtn.setBackgroundColor(Color.TRANSPARENT);
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        topBar.addView(closeBtn);

        View divider = new View(getContext());
        divider.setBackgroundColor(Color.parseColor("#E5E7EB"));
        divider.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));

        ProgressBar progressBar = new ProgressBar(getContext(), null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setIndeterminate(false);
        progressBar.setMax(100);
        progressBar.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        WebView webView = new WebView(getContext());
        webView.setLayoutParams(new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1f
        ));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        final String webViewUa = settings.getUserAgentString();

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookieManager.setAcceptThirdPartyCookies(webView, true);
        }

        // Clear stale ktdbcl cookies so Joomla initializes a clean session inside WebView,
        // while keeping Microsoft SSO cookies intact for faster subsequent logins.
        String existingKtdbclCookies = cookieManager.getCookie(KTDBCL_ORIGIN);
        if (existingKtdbclCookies != null && !existingKtdbclCookies.isEmpty()) {
            for (String part : existingKtdbclCookies.split(";")) {
                String[] kv = part.trim().split("=", 2);
                if (kv.length >= 1 && !kv[0].trim().isEmpty()) {
                    cookieManager.setCookie(KTDBCL_ORIGIN, kv[0].trim() + "=; Max-Age=0; Path=/");
                }
            }
            cookieManager.flush();
        }

        Runnable cancelDialog = () -> {
            if (completed.compareAndSet(false, true)) {
                JSObject res = new JSObject();
                res.put("cancelled", true);
                call.resolve(res);
            }
            if (dialog.isShowing()) {
                dialog.dismiss();
            }
        };

        closeBtn.setOnClickListener(v -> cancelDialog.run());
        dialog.setOnCancelListener(d -> cancelDialog.run());
        dialog.setOnKeyListener((DialogInterface d, int keyCode, KeyEvent event) -> {
            if (keyCode == KeyEvent.KEYCODE_BACK && event.getAction() == KeyEvent.ACTION_UP) {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    cancelDialog.run();
                }
                return true;
            }
            return false;
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress < 100) {
                    progressBar.setVisibility(View.VISIBLE);
                    progressBar.setProgress(newProgress);
                } else {
                    progressBar.setVisibility(View.GONE);
                }
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (completed.get() || url == null) return;

                // Step 1: On dang-nhap.html, automatically launch the portal's official Microsoft SSO link
                if (url.startsWith(KTDBCL_ORIGIN) && url.contains("dang-nhap.html")) {
                    if (triggeredMicrosoft.compareAndSet(false, true)) {
                        view.evaluateJavascript(
                            "(function(){var el=document.querySelector(\"[data-socialurl*='login.microsoftonline.com']\");if(el&&el.getAttribute('data-socialurl')){window.location.href=el.getAttribute('data-socialurl');return 'GO';}return 'STAY';})()",
                            null
                        );
                    }
                    return;
                }

                // Step 2: Once back on ktdbcl.actvn.edu.vn (after aksociallogin_finishLogin completes),
                // verify authenticated HVSV page and capture the live WebView cookie.
                if (url.startsWith(KTDBCL_ORIGIN) && !url.contains("aksociallogin_finishLogin")) {
                    view.evaluateJavascript(
                        "(function(){var h=document.body?document.body.innerHTML:'';if(h.indexOf('Hãy đăng nhập')!==-1)return 'UNAUTH';if(h.indexOf('eqa-learner-portal')!==-1||h.indexOf('Mã HVSV')!==-1||h.indexOf('Cổng HVSV')!==-1||h.indexOf('user.logout')!==-1||h.indexOf('Đăng xuất')!==-1)return 'AUTH';return 'OTHER';})()",
                        rawState -> {
                            String state = rawState != null ? rawState.replace("\"", "") : "";
                            if ("AUTH".equals(state)) {
                                if (completed.compareAndSet(false, true)) {
                                    cookieManager.flush();
                                    String rawCookie = cookieManager.getCookie(KTDBCL_ORIGIN);
                                    JSObject res = new JSObject();
                                    res.put("success", true);
                                    if (rawCookie != null && !rawCookie.isEmpty()) {
                                        res.put("cookie", rawCookie);
                                    }
                                    res.put("userAgent", webViewUa);
                                    res.put("redirectUrl", url);
                                    call.resolve(res);
                                    dialog.dismiss();
                                }
                            } else if ("OTHER".equals(state) && !url.contains("hvsv.html") && checkedHvsv.compareAndSet(false, true)) {
                                view.loadUrl(KTDBCL_HVSV_URL);
                            }
                        }
                    );
                }
            }
        });

        root.addView(topBar);
        root.addView(divider);
        root.addView(progressBar);
        root.addView(webView);
        dialog.setContentView(root);
        dialog.setOnDismissListener(d -> webView.destroy());
        dialog.show();

        // Start directly at KTDBCL login page so Joomla owns the exact WebView session cookie
        // throughout the entire Microsoft OAuth round-trip.
        webView.loadUrl(KTDBCL_LOGIN_URL);
    }

    private int dp(int value) {
        return Math.round(
            TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getContext().getResources().getDisplayMetrics()
            )
        );
    }
}
