package fun.tvparty.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The TV of the bar. The game is the site itself, full screen, so a new version of the game reaches every TV without
 * installing anything. What is here is only what a site cannot do alone: open from the home screen, understand the
 * remote, keep the screen on, and say something useful when there is no internet.
 */
public final class MainActivity extends Activity {
    private static final String GAME = BuildConfig.GAME_URL;
    private static final String NOTICE = "file:///android_asset/notice.html";
    /** The version of the browser inside the TV from which the site is drawn correctly. */
    private static final int OLDEST_BROWSER = 92;
    private static final long RETRY_MS = 5_000;
    /** Nothing on screen after this long is the same as having no internet. */
    private static final long PATIENCE_MS = 25_000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable tooLong = () -> notice("offline");
    private FrameLayout stage;
    private WebView web;
    /** Which notice is on screen, or null while it is the game. */
    private String notice;
    /** Counts the attempts, so that a late answer of an old one is ignored. */
    private int attempt;
    private long lastCrash = -60_000;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        stage = new FrameLayout(this);
        stage.setKeepScreenOn(true);
        setContentView(stage);
        open();
    }

    @SuppressLint("SetJavaScriptEnabled") // it is our own site, and no other address opens here
    private void open() {
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // a TV without the browser component, or in the middle of updating it
            web = null;
            TextView text = new TextView(this);
            text.setText(R.string.no_browser);
            text.setTextSize(28);
            text.setGravity(Gravity.CENTER);
            stage.addView(text);
            return;
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportZoom(false);
        s.setTextZoom(100); // the screen is measured for the letters it has: the size chosen in the system would cut them
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        web.setBackgroundColor(getColor(R.color.night));
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setVisibility(View.INVISIBLE); // the opening stays until there is something to see
        web.setWebViewClient(new Client());
        stage.addView(web);

        if (browserVersion(s.getUserAgentString()) < OLDEST_BROWSER) notice("old");
        else play();
    }

    static int browserVersion(String userAgent) {
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(userAgent == null ? "" : userAgent);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    private void play() {
        attempt++;
        notice = null;
        main.removeCallbacksAndMessages(null);
        main.postDelayed(tooLong, PATIENCE_MS);
        web.loadUrl(GAME + "/tv");
    }

    private void notice(String which) {
        attempt++;
        notice = which;
        main.removeCallbacksAndMessages(null);
        web.stopLoading();
        web.loadUrl(NOTICE + "#" + which);
        if (which.equals("offline")) main.postDelayed(this::lookForTheGame, RETRY_MS);
    }

    /** Asks for the game out of sight, so that the notice does not blink at every attempt. */
    private void lookForTheGame() {
        int mine = ++attempt;
        main.removeCallbacksAndMessages(null);
        new Thread(() -> {
            boolean there = answers();
            main.post(() -> {
                if (mine != attempt || web == null) return;
                if (there) play();
                else main.postDelayed(this::lookForTheGame, RETRY_MS);
            });
        }).start();
    }

    private static boolean answers() {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(GAME + "/health").openConnection();
            c.setConnectTimeout(6_000);
            c.setReadTimeout(6_000);
            c.setUseCaches(false);
            return c.getResponseCode() == 200;
        } catch (IOException e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri to = request.getUrl();
            if (notice != null && "tvparty".equals(to.getScheme())) { // the button of notice.html
                if (notice.equals("offline")) lookForTheGame();
                else play();
                return true;
            }
            return !to.toString().startsWith(GAME + "/"); // nothing else opens on this TV
        }

        @Override
        public void onPageCommitVisible(WebView view, String url) {
            if (notice == null) main.removeCallbacks(tooLong);
            view.setVisibility(View.VISIBLE);
            if (!view.hasFocus()) view.requestFocus(); // asking twice takes the remote away from the button it is on
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (notice == null && request.isForMainFrame()) notice("offline");
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            int status = response.getStatusCode();
            // 403 is how a protection in front of the site asks the browser to prove itself: that page solves itself
            if (notice == null && request.isForMainFrame() && status != 403) notice("offline");
        }

        /** TVs have little memory, and Android may end the page. Without this, it would end the whole app. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view != web) return true;
            boolean again = SystemClock.elapsedRealtime() - lastCrash < 10_000;
            lastCrash = SystemClock.elapsedRealtime();
            close();
            if (again) finish();
            else open();
            return true;
        }
    }

    @Override
    @SuppressLint("GestureBackNavigation") // a TV has the key, not the gesture
    public boolean dispatchKeyEvent(KeyEvent event) {
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_BUTTON_B:
                if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) back();
                return true;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
                // OK has a different name on each remote, and the site knows one: Enter
                return super.dispatchKeyEvent(new KeyEvent(event.getDownTime(), event.getEventTime(), event.getAction(),
                        KeyEvent.KEYCODE_ENTER, event.getRepeatCount(), event.getMetaState()));
            default:
                return super.dispatchKeyEvent(event);
        }
    }

    /** The game decides what Back does (see useBack.ts). When it has nothing left to close, the app closes. */
    private void back() {
        if (web == null || notice != null || web.getVisibility() != View.VISIBLE) {
            finish();
            return;
        }
        web.evaluateJavascript(
                "!window.dispatchEvent(new KeyboardEvent('keydown', { key: 'GoBack', bubbles: true, cancelable: true }))",
                handled -> { if (!"true".equals(handled)) finish(); });
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    /** TVs have no bars, but some boxes do. */
    @SuppressWarnings("deprecation") // the only way before Android 11
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            stage.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    /** In the background the bar goes silent, and the room waits. */
    @Override
    protected void onStop() {
        if (web != null) web.onPause();
        super.onStop();
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (web != null) web.onResume();
    }

    private void close() {
        attempt++;
        main.removeCallbacksAndMessages(null);
        if (web == null) return;
        stage.removeView(web);
        web.destroy();
        web = null;
    }

    @Override
    protected void onDestroy() {
        close();
        super.onDestroy();
    }
}
