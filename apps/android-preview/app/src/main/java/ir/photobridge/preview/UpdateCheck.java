package ir.photobridge.preview;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
final class UpdateCheck {
    private static final String MANIFEST="https://photobridge.ir/android/latest.json",PAGE="https://photobridge.ir/android/index.html";
    private UpdateCheck(){}
    static void start(Activity a){
        // Preview builds have a different certificate; never offer a public update to them.
        if(BuildConfig.BAZAAR||(a.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE)!=0)return;
        new Thread(()->{
            HttpsURLConnection c=null;
            try{
                c=(HttpsURLConnection)new URL(MANIFEST).openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(4000);c.setReadTimeout(4000);
                if(c.getResponseCode()!=200)return;
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                try(InputStream in=c.getInputStream()){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>32768)return;out.write(buf,0,n);}}
                JSONObject m=new JSONObject(out.toString("UTF-8"));
                if(!a.getPackageName().equals(m.optString("packageName"))||!PAGE.equals(m.optString("installUrl")))return;
                boolean modern=android.os.Build.VERSION.SDK_INT>=28;
                android.content.pm.PackageInfo info=a.getPackageManager().getPackageInfo(a.getPackageName(),modern?android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES:android.content.pm.PackageManager.GET_SIGNATURES);
                byte[] cert=(modern?info.signingInfo.getApkContentsSigners()[0]:info.signatures[0]).toByteArray();
                byte[] digest=java.security.MessageDigest.getInstance("SHA-256").digest(cert);
                StringBuilder hex=new StringBuilder();for(byte b:digest)hex.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
                if(!hex.toString().equalsIgnoreCase(m.optString("certificateSha256")))return;
                if(m.optLong("versionCode",0)<=(modern?info.getLongVersionCode():info.versionCode))return;
                final String version=m.optString("versionName","").replaceAll("[^0-9.]","");
                a.runOnUiThread(()->{if(a.isFinishing()||a.isDestroyed())return;new AlertDialog.Builder(a).setTitle("به‌روزرسانی فوتوبریج").setMessage("نسخه "+version+" آماده است. برای نصب نسخه جدید وارد صفحه رسمی دانلود شوید.").setPositiveButton("دانلود نسخه جدید",(d,w)->{try{a.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(PAGE)));}catch(Exception ignored){}}).setNegativeButton("بعداً",null).show();});
            }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
        },"pb-update-check").start();
    }
}