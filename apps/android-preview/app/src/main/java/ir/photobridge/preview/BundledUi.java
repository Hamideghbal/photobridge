package ir.photobridge.preview;

import android.content.Context;
import android.content.res.AssetManager;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

// Online uses live HTTPS; offline uses only the bundled, release-matched public application shell.
final class BundledUi {
    private static final String ORIGIN="https://photobridge.ir",PREFIX="bundled-ui/";
    private static final long TTL=60000;
    private final AssetManager assets;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Map<String,String> mime=new HashMap<>();
    private String revision="";
    private volatile long approvedUntil=0,checkedAt=-TTL;
    private volatile boolean checking=false,closed=false,offline=false;
    boolean isOffline(){return offline;}
    void setOffline(boolean value){offline=value;}
    void probeOnline(java.util.function.Consumer<Boolean> done){
        if(closed)return;
        io.execute(()->{boolean ok=false;HttpsURLConnection c=null;try{
            c=(HttpsURLConnection)new URL(ORIGIN+"/equipment-rental").openConnection();c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(2500);c.setReadTimeout(2500);ok=c.getResponseCode()==200;
        }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
        final boolean result=ok;if(!closed)main.post(()->done.accept(result));});
    }
    private WebResourceResponse local(String asset,String type){
        try{Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");
            return new WebResourceResponse(type,type.startsWith("text/")||type.equals("application/javascript")?"UTF-8":null,200,"OK",headers,assets.open(asset));
        }catch(IOException e){return null;}
    }
    private WebResourceResponse unavailable(){
        return new WebResourceResponse("application/json","UTF-8",503,"Offline",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream("{\"error\":\"offline_read_only\"}".getBytes(StandardCharsets.UTF_8)));
    }
    BundledUi(Context c){
        assets=c.getAssets();
        try(InputStream in=assets.open(PREFIX+"manifest.json");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);
            JSONObject m=new JSONObject(out.toString("UTF-8"));revision=m.getString("revision");
            JSONObject files=m.getJSONObject("files");Iterator<String> it=files.keys();
            while(it.hasNext()){String k=it.next();if(BundlePolicy.allowedPath(k))mime.put(k,files.getString(k));}
        }catch(Exception e){mime.clear();revision="";}
    }
    void start(Runnable ready){check(ready);}
    void refreshIfDue(){if(SystemClock.elapsedRealtime()-checkedAt>=TTL)check(null);}
    private synchronized void check(Runnable ready){
        if(closed)return;
        if(checking){if(ready!=null)main.post(ready);return;}
        checking=true;
        io.execute(()->{
            HttpsURLConnection c=null;
            try{
                if(!revision.isEmpty()&&!mime.isEmpty()){
                    // Existing public rental landing route returns the exact
                    // x-photobridge-deploy-revision response header.
                    c=(HttpsURLConnection)new URL(ORIGIN+"/equipment-rental").openConnection();
                    c.setRequestMethod("GET");c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(2500);c.setReadTimeout(2500);
                    c.setRequestProperty("Cache-Control","no-cache");
                    int status=c.getResponseCode();
                    if(status==200&&revision.equals(c.getHeaderField("x-photobridge-deploy-revision")))
                        approvedUntil=SystemClock.elapsedRealtime()+TTL;
                    else approvedUntil=0;
                }
            }catch(Exception e){approvedUntil=0;}
            finally{if(c!=null)c.disconnect();checkedAt=SystemClock.elapsedRealtime();checking=false;if(ready!=null&&!closed)main.post(ready);}
        });
    }
    WebResourceResponse intercept(WebResourceRequest request){
        if(!closed&&"GET".equals(request.getMethod())&&UploadPolicy.trustedPage(request.getUrl().toString())){
            String path=request.getUrl().getPath();
            if(path!=null&&(path.equals("/assets/playfair-display-latin-700-r1838.woff2")||path.equals("/assets/montserrat-latin-300-r1838.woff2"))&&mime.containsKey(path))return local(PREFIX+"web"+path,mime.get(path));
        }
        if(offline&&!closed){
            if(!UploadPolicy.trustedPage(request.getUrl().toString()))return unavailable();
            String p=request.getUrl().getPath();
            if(!"GET".equals(request.getMethod())||p==null||p.startsWith("/api/"))return unavailable();
            if(p.equals("/_pb_android_offline"))return local("offline-home.html","text/html");
            String page=BundlePolicy.page(p);
            if(page!=null){WebResourceResponse r=local(PREFIX+"pages/"+page,"text/html");return r!=null?r:unavailable();}
            String type=mime.get(p);
            if(type!=null){WebResourceResponse r=local(PREFIX+"web"+p,type);return r!=null?r:unavailable();}
            return unavailable();
        }
        if(!closed&&request.isForMainFrame()&&"GET".equals(request.getMethod())&&UploadPolicy.trustedPage(request.getUrl().toString())&&"/_pb_android_offline".equals(request.getUrl().getPath())){
            try{
                Map<String,String> headers=new HashMap<>();
                headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");
                headers.put("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
                return new WebResourceResponse("text/html","UTF-8",200,"OK",headers,assets.open("offline-home.html"));
            }catch(IOException ignored){}
        }
        if(closed||request.isForMainFrame()||!"GET".equals(request.getMethod())||SystemClock.elapsedRealtime()>=approvedUntil)return null;
        if(!UploadPolicy.trustedPage(request.getUrl().toString()))return null;
        String p=request.getUrl().getPath();if(!BundlePolicy.allowedPath(p))return null;
        String type=mime.get(p);if(type==null)return null;
        try{
            InputStream data=assets.open(PREFIX+"web"+p);
            Map<String,String> headers=new HashMap<>();
            headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");
            headers.put("X-PhotoBridge-Android-UI","bundled");
            return new WebResourceResponse(type,type.startsWith("text/")||type.equals("application/javascript")?"UTF-8":null,200,"OK",headers,data);
        }catch(Exception e){return null;}
    }
    synchronized void close(){closed=true;approvedUntil=0;io.shutdownNow();}
}
