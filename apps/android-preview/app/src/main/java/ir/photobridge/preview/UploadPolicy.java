package ir.photobridge.preview;
import java.net.URI;
import java.util.UUID;
import java.util.Locale;
public final class UploadPolicy {
    private UploadPolicy(){}
    static boolean trustedPage(String raw) {
        try {
            URI u=URI.create(raw);
            return "https".equalsIgnoreCase(u.getScheme()) && "photobridge.ir".equalsIgnoreCase(u.getHost())
                && u.getUserInfo()==null && (u.getPort()==-1 || u.getPort()==443);
        } catch(Exception e){return false;}
    }
    static boolean signedStorage(String raw) {
        try {
            URI u=URI.create(raw);
            if(!"https".equalsIgnoreCase(u.getScheme()) || !"files.photobridge.ir".equalsIgnoreCase(u.getHost())
                || u.getUserInfo()!=null || u.getFragment()!=null || (u.getPort()!=-1 && u.getPort()!=443)
                || u.getRawPath()==null || u.getRawPath().length()<2 || u.getRawQuery()==null) return false;
            boolean signature=false,algorithm=false;
            for(String p:u.getRawQuery().split("&")){
                String lower=p.toLowerCase(Locale.ROOT);
                if(lower.startsWith("x-amz-signature=") && p.length()>16) signature=true;
                if(lower.equals("x-amz-algorithm=aws4-hmac-sha256")) algorithm=true;
            }
            return signature&&algorithm;
        }catch(Exception e){return false;}
    }
    static UUID id(String s){UUID u=UUID.fromString(s);if(!u.toString().equals(s))throw new IllegalArgumentException("invalid_id");return u;}
    static String contentType(String v){
        if(v==null || v.isEmpty())return "";
        if(v.length()>150 || !v.matches("[A-Za-z0-9!#$&^_.+\\-]+/[A-Za-z0-9!#$&^_.+\\-]+"))throw new IllegalArgumentException("invalid_content_type");
        return v;
    }
}
