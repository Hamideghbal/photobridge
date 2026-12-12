package ir.photobridge.preview;
import java.util.Locale;
final class BundlePolicy {
    private BundlePolicy(){}
    static boolean allowedPath(String path){
        if(path==null||!path.startsWith("/")||path.contains("..")||path.contains("\\")||path.contains("//")||!path.matches("/[A-Za-z0-9_./-]+"))return false;
        String p=path.toLowerCase(Locale.ROOT);
        if(p.startsWith("/api/")||p.startsWith("/uploads/")||p.startsWith("/desktop-ui/")||p.startsWith("/lab-desktop-ui/"))return false;
        return p.matches(".*\\.(js|css|woff2?|ttf|svg|png|webp|ico)$");
    }
}
