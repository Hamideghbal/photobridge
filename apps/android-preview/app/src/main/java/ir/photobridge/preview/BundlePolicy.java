package ir.photobridge.preview;
import java.util.Locale;
final class BundlePolicy {
    private BundlePolicy(){}
    static String page(String p){
        if(p==null)return null;
        if(p.matches("/rental(?:/[^?]*)?"))return "rental.html";
        if(p.matches("/equipment-rental/book(?:/[^?]*)?"))return "book.html";
        if(p.matches("/(?:photographer|lab|admin)(?:/[^?]*)?")||p.equals("/login"))return "index.html";
        return null;
    }
    static boolean allowedPath(String path){
        if(path==null||!path.startsWith("/")||path.contains("..")||path.contains("\\")||path.contains("//")||!path.matches("/[A-Za-z0-9_./-]+"))return false;
        String p=path.toLowerCase(Locale.ROOT);
        if(p.startsWith("/api/")||p.startsWith("/uploads/")||p.startsWith("/desktop-ui/")||p.startsWith("/lab-desktop-ui/"))return false;
        return p.matches(".*\\.(js|css|woff2?|ttf|svg|png|webp|ico|jpe?g)$");
    }
}
