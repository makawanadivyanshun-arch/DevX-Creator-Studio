# Keep WebView JavaScript bridge interface methods
-keepclassmembers class com.fromdevstudio.hinditube.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
