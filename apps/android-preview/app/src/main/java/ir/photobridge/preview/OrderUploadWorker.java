package ir.photobridge.preview;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.webkit.CookieManager;
import androidx.core.app.NotificationCompat;
import androidx.work.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

public final class OrderUploadWorker extends Worker {
    private static final String ORIGIN="https://photobridge.ir",CHANNEL="photobridge_order_upload_v2";
    private volatile HttpsURLConnection connection;
    private String order,lab,owner,cookie;
    private int percent,last=-1;private long lastNotice;
    private static class HttpError extends IOException { final int status;HttpError(int s){super("http_"+s);status=s;} }
    public OrderUploadWorker(Context c,WorkerParameters p){super(c,p);}
    private int notificationId(){return 10000+(order.hashCode()&0x3fffffff);}
    private Notification notification(String title,String message,boolean ongoing){
        Context c=getApplicationContext();NotificationManager nm=c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL,"ارسال سفارش فوتوبریج",NotificationManager.IMPORTANCE_LOW));
        Intent intent=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open=PendingIntent.getActivity(c,notificationId(),intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder builder=new NotificationCompat.Builder(c,CHANNEL).setSmallIcon(R.drawable.ic_photobridge)
            .setLargeIcon(android.graphics.BitmapFactory.decodeResource(c.getResources(),R.drawable.photobridge_launcher))
            .setStyle(new NotificationCompat.BigTextStyle().bigText("\u200F"+message))
            .setContentTitle("\u200F"+title).setContentText("\u200F"+message).setContentIntent(open)
            .setOnlyAlertOnce(true).setOngoing(ongoing).setAutoCancel(!ongoing).setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
        if(ongoing)builder.setProgress(100,percent,false).addAction(0,"توقف",WorkManager.getInstance(c).createCancelPendingIntent(getId()));
        return builder.build();
    }
    private ForegroundInfo foreground(){
        Notification n=notification("فوتوبریج · ارسال کل سفارش",percent+"٪ از مجموع ارسال",true);
        return Build.VERSION.SDK_INT>=29?new ForegroundInfo(notificationId(),n,ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC):new ForegroundInfo(notificationId(),n);
    }
    private void update(long done,long total,boolean verified)throws Exception{
        percent=verified?100:(int)Math.min(99,Math.max(0,done*99.0/Math.max(1,total)));
        long now=android.os.SystemClock.elapsedRealtime();
        if(percent!=last&&now-lastNotice>=500){last=percent;lastNotice=now;setProgressAsync(new Data.Builder().putInt("percent",percent).build());setForegroundAsync(foreground());}
    }
    private void resultNotice(boolean ok,boolean retry){
        try{
            NotificationManager nm=getApplicationContext().getSystemService(NotificationManager.class);
            // Separate stable ID survives WorkManager removing its foreground notification.
            nm.notify(notificationId()^0x40000000,notification(ok?"ارسال سفارش تکمیل شد":retry?"ارسال سفارش متوقف موقت شد":"ارسال سفارش نیاز به بررسی دارد",
                ok?"۱۰۰٪ · تمام عکس‌ها و ثبت نهایی سفارش توسط سرور تأیید شد.":retry?"با برقراری اینترنت، همین سفارش دوباره بررسی می‌شود.":"برای ادامه همین سفارش، برنامه را باز کنید.",false));
        }catch(Exception ignored){}
    }
    private void alive()throws IOException{if(isStopped())throw new InterruptedIOException("cancelled");}
    private JSONObject api(String path,String method,JSONObject body,int count)throws Exception{
        alive();
        if(!Objects.equals(cookie,CookieManager.getInstance().getCookie(ORIGIN)))throw new HttpError(401);
        String url=ORIGIN+path+(path.startsWith("/api/customer/")?(path.contains("?")?"&":"?")+"_lab="+lab:"");
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();connection=c;
        try{
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(25000);c.setReadTimeout(60000);c.setRequestMethod(method);
            c.setRequestProperty("Cookie",cookie);c.setRequestProperty("x-photobridge-portal","photographer");
            c.setRequestProperty("Origin",ORIGIN);c.setRequestProperty("Accept","application/json");
            if(count>0)c.setRequestProperty("x-photobridge-upload-count",String.valueOf(count));
            if(!method.equals("GET")){
                byte[] bytes=(body==null?"{}":body.toString()).getBytes(StandardCharsets.UTF_8);
                c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");c.setFixedLengthStreamingMode(bytes.length);
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            int status=c.getResponseCode();if(status<200||status>=300)throw new HttpError(status);
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){if(out.size()+n>16*1024*1024)throw new IOException("response_too_large");out.write(buf,0,n);}
                return new JSONObject(out.toString("UTF-8"));
            }
        }finally{connection=null;c.disconnect();}
    }
    private void checkOwner()throws Exception{
        JSONObject who=api("/api/auth/me","GET",null,0).optJSONObject("user");
        if(who==null||!owner.equals(who.optString("userId",who.optString("id"))))throw new HttpError(401);
    }
    private boolean submitted(JSONObject response)throws Exception{
        JSONObject o=response.optJSONObject("order");
        if(o==null||!order.equals(o.optString("id")))throw new IOException("order_identity_mismatch");
        String state=o.optString("status");
        if(state.isEmpty()||state.equals("cancelled")||state.equals("deleted"))throw new HttpError(409);
        return !state.equals("uploading");
    }
    private void upload(String url,File file,String type,long before,long total)throws Exception{
        if(!UploadPolicy.signedStorage(url))throw new IOException("invalid_storage_url");
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();connection=c;
        try{
            c.setInstanceFollowRedirects(false);c.setRequestMethod("PUT");c.setDoOutput(true);
            c.setConnectTimeout(25000);c.setReadTimeout(60000);c.setFixedLengthStreamingMode(file.length());
            if(!type.isEmpty())c.setRequestProperty("Content-Type",UploadPolicy.contentType(type));
            long done=0;try(InputStream in=new BufferedInputStream(new FileInputStream(file));OutputStream out=c.getOutputStream()){
                byte[] buf=new byte[128*1024];int n;while((n=in.read(buf))!=-1){alive();out.write(buf,0,n);done+=n;update(before+(long)(done*.94),total,false);}
            }
            int status=c.getResponseCode();if(status<200||status>=300)throw new HttpError(status);
        }finally{connection=null;c.disconnect();}
    }
    private String hash(File f)throws Exception{
        MessageDigest sha=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new BufferedInputStream(new FileInputStream(f))){byte[] b=new byte[128*1024];int n;while((n=in.read(b))!=-1){alive();sha.update(b,0,n);}}
        StringBuilder s=new StringBuilder();for(byte b:sha.digest())s.append(String.format(Locale.ROOT,"%02x",b&255));return s.toString();
    }
    private boolean ready(JSONObject v){return v.optBoolean("ok")&&!v.optBoolean("processing");}
    private void verify(String id)throws Exception{
        JSONObject body=new JSONObject().put("fileId",id);
        try{if(ready(api("/api/customer/uploads/complete","POST",body,0)))return;}
        catch(HttpError e){if(e.status!=408&&e.status!=502&&e.status!=503&&e.status!=504)throw e;}
        long end=android.os.SystemClock.elapsedRealtime()+240000;
        while(android.os.SystemClock.elapsedRealtime()<end){
            alive();Thread.sleep(1600);
            try{if(ready(api("/api/customer/uploads/status/"+id,"GET",null,0)))return;}
            catch(HttpError e){if(e.status==409){if(ready(api("/api/customer/uploads/complete","POST",body,0)))return;}else if(e.status!=408&&e.status!=502&&e.status!=503&&e.status!=504)throw e;}
        }
        throw new HttpError(408);
    }
    @Override public Result doWork(){
        File dir=null;
        try{
            order=UploadPolicy.id(getInputData().getString("order")).toString();dir=OrderQueue.dir(getApplicationContext(),order);
            JSONObject plan=OrderQueue.read(new File(dir,"manifest.json"));
            lab=UploadPolicy.id(plan.getString("lab")).toString();owner=UploadPolicy.id(plan.getString("owner")).toString();
            cookie=CookieManager.getInstance().getCookie(ORIGIN);if(cookie==null||cookie.isEmpty())throw new HttpError(401);
            setForegroundAsync(foreground()).get();checkOwner();
            JSONObject remote=null;try{remote=api("/api/customer/orders/"+order,"GET",null,0);}catch(HttpError e){if(e.status!=404)throw e;}
            if(remote!=null&&submitted(remote)){resultNotice(true,false);NativeUploadWorker.remove(dir);return Result.success();}
            if(remote==null){
                JSONObject settings=new JSONObject(plan.getJSONObject("settings").toString()).put("mode","print").put("recoveryId",order);
                JSONObject created=api("/api/customer/recovery-orders","POST",settings,0);
                if(submitted(created)){resultNotice(true,false);NativeUploadWorker.remove(dir);return Result.success();}
                remote=api("/api/customer/orders/"+order,"GET",null,0);
            }
            JSONArray files=plan.getJSONArray("files"),existing=remote.optJSONArray("files");
            Set<String> verified=new HashSet<>();
            if(existing!=null)for(int i=0;i<existing.length();i++){JSONObject f=existing.getJSONObject(i);if("active".equals(f.optString("original_state")))verified.add(f.optString("id"));}
            long total=0,done=0;for(int i=0;i<files.length();i++)total+=files.getJSONObject(i).getLong("size");
            for(int i=0;i<files.length();i++){
                alive();JSONObject f=files.getJSONObject(i);String id=UploadPolicy.id(f.getString("id")).toString();long size=f.getLong("size");
                if(!verified.contains(id)){
                    File photo=new File(dir,id+".bin");
                    if(photo.length()!=size||!hash(photo).equals(f.getString("checksum")))throw new IOException("original_missing_or_changed");
                    JSONObject payload=new JSONObject(f.getJSONObject("payload").toString()).put("orderId",order).put("clientFileId",id).put("checksum",f.getString("checksum")).put("pbTraceAttemptId",UUID.randomUUID().toString());
                    JSONObject registered=api("/api/customer/uploads/recovery-presign","POST",payload,0);
                    if(!id.equals(registered.optString("fileId")))throw new IOException("file_identity_mismatch");
                    JSONObject probe=api("/api/customer/uploads/"+id+"/retry","POST",null,0);
                    if(!id.equals(probe.optString("fileId"))||!probe.has("uploaded"))throw new IOException("probe_invalid");
                    if(!probe.getBoolean("uploaded"))upload(probe.getString("uploadUrl"),photo,f.optString("type"),done,total);
                    verify(id);
                }
                done+=size;update(done,total,false);
            }
            checkOwner();
            JSONObject result;
            try{result=api("/api/customer/orders/"+order+"/submit","POST",null,files.length());}
            catch(Exception e){result=api("/api/customer/orders/"+order,"GET",null,0);if(!submitted(result))throw e;}
            if(!submitted(result))throw new IOException("finalization_pending");
            update(total,total,true);resultNotice(true,false);NativeUploadWorker.remove(dir);return Result.success();
        }catch(Exception e){
            if(isStopped())return Result.failure();
            int status=e instanceof HttpError?((HttpError)e).status:0;
            boolean retry=(status==408||status==429||status>=500||e instanceof java.net.SocketException||e instanceof java.net.SocketTimeoutException||e instanceof java.net.UnknownHostException)&&getRunAttemptCount()<5;
            if(order!=null)resultNotice(false,retry);
            return retry?Result.retry():Result.failure(new Data.Builder().putString("error",status==401?"login_required":"order_upload_incomplete").build());
        }finally{connection=null;cookie=null;}
    }
    @Override public void onStopped(){HttpsURLConnection c=connection;if(c!=null)c.disconnect();super.onStopped();}
}
