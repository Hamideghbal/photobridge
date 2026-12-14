package ir.photobridge.preview;
import java.net.URI;
import java.util.Locale;
final class BazaarPolicy {
    private BazaarPolicy(){}
    // Temporary review-candidate guard; not an entitlement or server security boundary.
    // These payment creation paths were checked against the pinned production server.
    static boolean blockedDigitalPurchase(String raw,String method){
        if(!"POST".equalsIgnoreCase(method)||!UploadPolicy.trustedPage(raw))return false;
        try{
            String path=URI.create(raw).normalize().getPath();
            if(path==null)return false;
            switch(path){
                case "/api/rental/subscription/zibal/request":
                case "/api/rental/subscription/renewals":
                case "/api/lab/subscription/zibal/request":
                case "/api/lab/subscription/renewals/presign":
                case "/api/lab/services-wallet/zibal/request":
                case "/api/lab/services-wallet/topups":
                case "/api/customer/services-wallet/zibal/request":
                case "/api/rental/sms-wallet/zibal/request":
                    return true;
                default:
                    return path.matches("/api/public/ai/orders/[A-Za-z0-9_-]+/(?:upgrade-original/)?payment");
            }
        }catch(Exception e){return false;}
    }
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