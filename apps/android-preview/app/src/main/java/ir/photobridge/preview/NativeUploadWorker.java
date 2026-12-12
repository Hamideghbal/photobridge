package ir.photobridge.preview;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.work.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

public final class NativeUploadWorker extends Worker {
    private static final String CHANNEL="photobridge_preview_upload";
    private volatile HttpsURLConnection connection;
    public NativeUploadWorker(Context c, WorkerParameters p){super(c,p);}
    static File root(Context c){return new File(c.getNoBackupFilesDir(),"native-upload-v1");}
    static void remove(File dir){File[] files=dir.listFiles();if(files!=null)for(File f:files)f.delete();dir.delete();}
    private ForegroundInfo notice(long done,long total){
        Context c=getApplicationContext();
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=new NotificationChannel(CHANNEL,"ارسال عکس فوتوبریج",NotificationManager.IMPORTANCE_LOW);
        nm.createNotificationChannel(channel);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        int percent=total>0?(int)Math.min(100,done*100L/total):0;
        NotificationCompat.Builder builder=new NotificationCompat.Builder(c,CHANNEL).setSmallIcon(R.drawable.photobridge_notice)
            .setLargeIcon(android.graphics.BitmapFactory.decodeResource(c.getResources(),R.drawable.photobridge_launcher))
            .setContentTitle("\u200Fفوتوبریج · ارسال بومی عکس")
            .setContentText("\u200F"+percent+"٪ انتقال فایل؛ تأیید سفارش در برنامه")
            .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
            .setProgress(100,percent,total<=0)
            .addAction(0,"توقف",WorkManager.getInstance(c).createCancelPendingIntent(getId()));
        Notification n=NoticeUi.apply(c,builder,"فوتوبریج · ارسال بومی عکس",percent+"٪ انتقال فایل؛ تأیید سفارش در برنامه",true,percent,total<=0).build();
        int id=(getId().hashCode()&0x3fffffff)+100;
        return Build.VERSION.SDK_INT>=29?new ForegroundInfo(id,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC):new ForegroundInfo(id,n);
    }
    @Override public Result doWork(){
        File dir=new File(root(getApplicationContext()),getId().toString());
        File photo=new File(dir,"photo.bin"),meta=new File(dir,"request.json");
        // Never replay an ambiguous PUT automatically after worker interruption.
        // The existing server recovery protocol probes the same stable file first.
        if(getRunAttemptCount()>0){remove(dir);return Result.failure(new Data.Builder().putInt("http",0).build());}
        try{
            JSONObject request=new JSONObject(new String(java.nio.file.Files.readAllBytes(meta.toPath()),StandardCharsets.UTF_8));
            String url=request.getString("url"),type=UploadPolicy.contentType(request.optString("type"));
            long total=request.getLong("size");
            if(!UploadPolicy.signedStorage(url)||total<=0||photo.length()!=total)throw new IOException("invalid_request");
            setForegroundAsync(notice(0,total)).get();
            if(isStopped())return Result.failure();
            HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();connection=c;
            c.setInstanceFollowRedirects(false);c.setRequestMethod("PUT");c.setDoOutput(true);
            c.setConnectTimeout(25000);c.setReadTimeout(60000);c.setFixedLengthStreamingMode(total);
            if(!type.isEmpty())c.setRequestProperty("Content-Type",type);
            long done=0,last=0;
            try(InputStream in=new BufferedInputStream(new FileInputStream(photo));OutputStream out=c.getOutputStream()){
                byte[] buffer=new byte[128*1024];int count;
                while((count=in.read(buffer))!=-1){
                    if(isStopped())throw new InterruptedIOException("cancelled");
                    out.write(buffer,0,count);done+=count;
                    long now=android.os.SystemClock.elapsedRealtime();
                    if(now-last>600){last=now;setProgressAsync(new Data.Builder().putLong("done",done).putLong("total",total).build());setForegroundAsync(notice(done,total));}
                }
            }
            int status=c.getResponseCode();
            if(status>=200&&status<300)return Result.success(new Data.Builder().putInt("http",status).build());
            return Result.failure(new Data.Builder().putInt("http",status).build());
        }catch(Exception ignored){return Result.failure(new Data.Builder().putInt("http",0).build());}
        finally{HttpsURLConnection c=connection;connection=null;if(c!=null)c.disconnect();remove(dir);}
    }
    @Override public void onStopped(){HttpsURLConnection c=connection;if(c!=null)c.disconnect();super.onStopped();}
}
