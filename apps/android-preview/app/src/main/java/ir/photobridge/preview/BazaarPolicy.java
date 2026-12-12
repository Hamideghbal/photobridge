package ir.photobridge.preview;
import java.net.URI;
import java.util.Locale;
final class BazaarPolicy {
    private BazaarPolicy(){}
    static boolean blockedDownload(String raw){
        try{
            URI u=URI.create(raw);String host=u.getHost();String path=u.getPath();
            if(host==null)return false;
            host=host.toLowerCase(Locale.ROOT);path=path==null?"":path.toLowerCase(Locale.ROOT);
            if(host.equals("myket.ir")||host.endsWith(".myket.ir")||host.equals("play.google.com")||host.equals("f-droid.org")||host.endsWith(".f-droid.org"))return true;
            if(path.endsWith(".apk")||path.endsWith(".apks")||path.endsWith(".xapk"))return true;
            return host.equals("photobridge.ir")&&(path.equals("/android")||path.startsWith("/android/"));
        }catch(Exception e){return false;}
    }
}