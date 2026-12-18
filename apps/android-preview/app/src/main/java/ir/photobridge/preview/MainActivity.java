package ir.photobridge.preview;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import android.widget.*;
import android.view.*;
import androidx.webkit.*;
import androidx.work.*;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import android.util.Base64;

public final class MainActivity extends Activity {
    private static final String ORIGIN="https://photobridge.ir";
    private static final int PICK=1001;
    private static final long MAX_FILE=512L*1024*1024;
    private static final int CHUNK=256*1024;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private BundledUi bundledUi;
    private boolean bridgeEnabled;
    private LinearLayout bazaarFooter;
    private boolean bazaarUiBridge;
    private WorkManager work;
    private OrderQueue orders;
    private final Set<String> staging=new HashSet<>();
    private boolean nativeEnabled=true;
    private static final String OFFLINE=ORIGIN+"/_pb_android_offline";
    private static final String LOGIN=ORIGIN+"/photographer/login?pb2092Launch=1";
    private final Handler uiHandler=new Handler(Looper.getMainLooper());
    private android.net.ConnectivityManager.NetworkCallback networkCallback;
    private boolean switching=false;
    private final Runnable reconnectPoll=new Runnable(){public void run(){
        if(isFinishing()||isDestroyed())return;
        if(bundledUi!=null&&bundledUi.isOffline()&&connected()&&!switching){
            switching=true;bundledUi.probeOnline(ok->{switching=false;if(ok&&bundledUi.isOffline()&&!isFinishing()&&!isDestroyed()){
                bundledUi.setOffline(false);notifyConnection(false);
            }});
        }
        uiHandler.postDelayed(this,12000);
    }};
    private boolean connected(){
        android.net.ConnectivityManager cm=(android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
        android.net.NetworkCapabilities cap=cm==null?null:cm.getNetworkCapabilities(cm.getActiveNetwork());
        return cap!=null&&cap.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }
    private void notifyConnection(boolean offline){
        if(web!=null)web.evaluateJavascript("window.pbAndroidNetworkChanged&&window.pbAndroidNetworkChanged("+offline+")",null);
    }
    private void showOffline(){
        if(isFinishing()||isDestroyed()||bundledUi.isOffline())return;
        bundledUi.setOffline(true);
        notifyConnection(true);
    }
    private String assetScript(String name)throws IOException{
        try(InputStream in=getAssets().open(name);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);return out.toString("UTF-8");
        }
    }
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        if(BuildConfig.BAZAAR&&!PrivacyNotice.accepted(this)){
            PrivacyNotice.request(this,()->initialize(b));return;
        }
        initialize(b);
    }
    private static WebResourceResponse bazaarBlockedRequest(WebResourceRequest req){
        String url=req.getUrl().toString();
        if(BazaarPolicy.blockedDownload(url))return new WebResourceResponse("text/plain","UTF-8",403,"Unavailable",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));
        if(BazaarPolicy.blockedDigitalPurchase(url,req.getMethod())){
            String body="{\"error\":\"bazaar_billing_not_available\",\"message\":\"پرداخت اشتراک و اعتبار دیجیتال در نسخه بازار هنوز فعال نشده است.\"}";
            return new WebResourceResponse("application/json","UTF-8",403,"Unavailable",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
        }
        return null;
    }
    private void setBazaarFooter(boolean show){
        if(bazaarFooter!=null&&bazaarFooter.getVisibility()!=(show?View.VISIBLE:View.GONE))
            bazaarFooter.setVisibility(show?View.VISIBLE:View.GONE);
    }
    private static boolean entryPage(String raw){
        try{
            Uri u=Uri.parse(raw);String path=u.getPath();
            return !UploadPolicy.trustedPage(raw)||path==null||path.matches("(?i).*/(?:login|register|signup|forgot-password|reset-password)(?:/.*)?")||u.getQueryParameter("logged_out")!=null;
        }catch(Exception e){return true;}
    }
    private void installBazaarUiBridge(){
        if(!BuildConfig.BAZAAR||!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
        try{
            WebViewCompat.addWebMessageListener(web,"PBAndroidPolicyUi",Collections.singleton(ORIGIN),(view,message,origin,main,reply)->{
                if(!main||!UploadPolicy.trustedPage(origin.toString())||isFinishing()||isDestroyed())return;
                String action=message.getData();
                if(action==null||action.length()>32)return;
                switch(action){
                    case "menu-ready":setBazaarFooter(entryPage(web.getUrl()));break;
                    case "menu-missing":setBazaarFooter(true);break;
                    case "privacy":PrivacyNotice.show(this);break;
                    case "report":ContentReport.show(this);break;
                }
            });
            bazaarUiBridge=true;
            if(WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))
                WebViewCompat.addDocumentStartJavaScript(web,assetScript("bazaar-policy-ui.js"),Collections.singleton(ORIGIN));
        }catch(Exception e){setBazaarFooter(true);}
    }
    private void installRentalViewport(){
        if(WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))try{
            WebViewCompat.addDocumentStartJavaScript(web,assetScript("rental-modal-viewport.js"),Collections.singleton(ORIGIN));
        }catch(Exception ignored){}
    }
    private void initialize(Bundle b){
        if(isFinishing()||isDestroyed()||web!=null)return;
        work=WorkManager.getInstance(this);orders=new OrderQueue(this);
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(Color.rgb(247,241,231));
        if(Build.VERSION.SDK_INT>=35)layout.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets a=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(a.left,a.top,a.right,a.bottom);return insets;});
        web=new WebView(this);web.setBackgroundColor(Color.rgb(247,241,231));
        layout.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        if(BuildConfig.BAZAAR){
            TextView privacy=new TextView(this);privacy.setText("حریم خصوصی و اطلاعات کاربران");privacy.setTextSize(13);privacy.setGravity(Gravity.CENTER);privacy.setTextColor(Color.rgb(26,51,87));
            privacy.setMinHeight((int)(48*getResources().getDisplayMetrics().density));privacy.setOnClickListener(v->PrivacyNotice.show(this));
            LinearLayout footer=new LinearLayout(this);bazaarFooter=footer;footer.setOrientation(LinearLayout.HORIZONTAL);footer.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
            footer.addView(privacy,new LinearLayout.LayoutParams(0,-2,1));
            TextView report=new TextView(this);report.setText("گزارش محتوای نامناسب");report.setTextSize(13);report.setGravity(Gravity.CENTER);report.setTextColor(Color.rgb(26,51,87));
            report.setMinHeight((int)(48*getResources().getDisplayMetrics().density));report.setOnClickListener(v->ContentReport.show(this));footer.addView(report,new LinearLayout.LayoutParams(0,-2,1));
            ProjectTypeface.apply(footer);
            layout.addView(footer,new LinearLayout.LayoutParams(-1,-2));
        }
        setContentView(layout);
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if(BuildConfig.BAZAAR){
            settings.setCacheMode(WebSettings.LOAD_NO_CACHE);web.clearCache(true);
            // Also cover network requests initiated by a web service worker.
            ServiceWorkerController sw=ServiceWorkerController.getInstance();
            sw.getServiceWorkerWebSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);
            sw.setServiceWorkerClient(new ServiceWorkerClient(){
                @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest req){return bazaarBlockedRequest(req);}
            });
        }
        settings.setJavaScriptCanOpenWindowsAutomatically(false);settings.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        bundledUi=new BundledUi(this);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                if(BuildConfig.BAZAAR){WebResourceResponse denied=bazaarBlockedRequest(req);if(denied!=null)return denied;}
                return bundledUi.intercept(req);
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                super.onPageStarted(v,url,icon);if(BuildConfig.BAZAAR&&entryPage(url))setBazaarFooter(true);if(!bundledUi.isOffline())bundledUi.refreshIfDue();
            }
            @Override public void onPageFinished(WebView v,String url){
                super.onPageFinished(v,url);
                if(!UploadPolicy.trustedPage(url))return;
                try{v.evaluateJavascript(assetScript("rental-modal-viewport.js"),null);}catch(IOException ignored){}
                if(bazaarUiBridge)try{v.evaluateJavascript(assetScript("bazaar-policy-ui.js"),null);}catch(IOException ignored){setBazaarFooter(true);}
            }
            @Override public void doUpdateVisitedHistory(WebView v,String url,boolean reload){
                super.doUpdateVisitedHistory(v,url,reload);
                if(BuildConfig.BAZAAR&&entryPage(url))setBazaarFooter(true);
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame()&&UploadPolicy.trustedPage(req.getUrl().toString())&&!OFFLINE.equals(req.getUrl().toString())&&
                    (error.getErrorCode()==ERROR_HOST_LOOKUP||error.getErrorCode()==ERROR_CONNECT||error.getErrorCode()==ERROR_TIMEOUT||error.getErrorCode()==ERROR_IO))
                    {showOffline();web.loadUrl(req.getUrl().toString());}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                String url=req.getUrl().toString();
                if(BuildConfig.BAZAAR&&BazaarPolicy.blockedDownload(url))return true;
                if(!req.isForMainFrame())return false;
                if(UploadPolicy.trustedPage(url))return false;
                if(req.hasGesture() && "https".equals(req.getUrl().getScheme()))try{startActivity(new Intent(Intent.ACTION_VIEW,req.getUrl()));}catch(Exception ignored){}
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onJsAlert(WebView view,String url,String message,JsResult result){
                if(!UploadPolicy.trustedPage(url))return false;
                showPersianDialog("اطلاع‌رسانی فوتوبریج",message,result,false);return true;
            }
            @Override public boolean onJsConfirm(WebView view,String url,String message,JsResult result){
                if(!UploadPolicy.trustedPage(url))return false;
                showPersianDialog("تأیید عملیات",message,result,true);return true;
            }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams p){
                if(chooser!=null)chooser.onReceiveValue(null);chooser=cb;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                String[] types=Arrays.stream(p.getAcceptTypes()).filter(t->t.contains("/")&&!t.isEmpty()).toArray(String[]::new);
                if(types.length>0)i.putExtra(Intent.EXTRA_MIME_TYPES,types);
                try{startActivityForResult(i,PICK);}catch(ActivityNotFoundException e){chooser.onReceiveValue(null);chooser=null;}
                return true;
            }
        });
        bridgeEnabled=WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)&&WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
        if(bridgeEnabled)try{
            WebViewCompat.addWebMessageListener(web,"PBAndroidTransfer",Collections.singleton(ORIGIN),(view,message,origin,main,reply)->{
                if(!main||!UploadPolicy.trustedPage(origin.toString())||bundledUi.isOffline())return;
                String data=message.getData();if(data==null||data.length()>400000)return;
                io.execute(()->handle(data,reply));
            });
            String js;
            try(InputStream in=getAssets().open("native-transfer.js")){ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);js=out.toString("UTF-8");}
            String installed="(()=>{try{Object.defineProperty(navigator,'standalone',{configurable:true,get:()=>true});Object.defineProperty(window,'pbAndroidInstalled',{value:true});sessionStorage.setItem('pbR1726InstallDismissed','1');}catch{}const hide=()=>{const el=document.getElementById('pbR1726InstallBanner');if(el&&!el.hidden)el.hidden=true;};addEventListener('beforeinstallprompt',e=>e.preventDefault(),true);document.addEventListener('DOMContentLoaded',()=>{hide();new MutationObserver(hide).observe(document.body,{childList:true,subtree:true});},{once:true});})();";
            WebViewCompat.addDocumentStartJavaScript(web,(BuildConfig.BAZAAR?"Object.defineProperty(window,'pbAndroidBazaar',{value:true});\n":"")+installed+"\n"+assetScript("local-launch.js")+"\n"+assetScript("offline-shell.js")+"\n"+js,Collections.singleton(ORIGIN));
        }catch(Exception e){bridgeEnabled=false;}
        installRentalViewport();installBazaarUiBridge();
        if(!BuildConfig.BAZAAR)requestUploadNotifications();
        io.execute(()->cleanup());
        if(!connected()){bundledUi.setOffline(true);web.loadUrl(LOGIN);}
        else if(b==null||web.restoreState(b)==null){web.loadUrl(LOGIN);bundledUi.refreshIfDue();}
        else bundledUi.refreshIfDue();
        android.net.ConnectivityManager cm=(android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
        if(cm!=null){networkCallback=new android.net.ConnectivityManager.NetworkCallback(){
            @Override public void onLost(android.net.Network n){runOnUiThread(()->{if(!connected())showOffline();});}
        };try{cm.registerDefaultNetworkCallback(networkCallback);}catch(Exception ignored){}}
        uiHandler.postDelayed(reconnectPoll,4000);
        UpdateCheck.start(this);
    }
    private void showPersianDialog(String title,String message,JsResult result,boolean confirm){
        if(isFinishing()||isDestroyed()){result.cancel();return;}
        LinearLayout panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        int px=(int)(22*getResources().getDisplayMetrics().density);panel.setPadding(px,px,px,px);
        ImageView logo=new ImageView(this);logo.setImageResource(R.drawable.photobridge_launcher);
        int size=(int)(52*getResources().getDisplayMetrics().density);LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(size,size);lp.gravity=Gravity.CENTER_HORIZONTAL;panel.addView(logo,lp);
        TextView heading=new TextView(this);heading.setText(title);heading.setTextSize(18);heading.setTypeface(null,android.graphics.Typeface.BOLD);heading.setTextColor(Color.rgb(26,51,87));heading.setGravity(Gravity.CENTER);panel.addView(heading);
        TextView body=new TextView(this);body.setText(message);body.setTextSize(15);body.setTextColor(Color.rgb(45,55,72));body.setGravity(Gravity.RIGHT);body.setTextDirection(View.TEXT_DIRECTION_RTL);body.setPadding(0,px,0,0);panel.addView(body);
        AlertDialog.Builder builder=new AlertDialog.Builder(this).setView(panel).setPositiveButton(confirm?"تأیید":"متوجه شدم",(d,x)->result.confirm()).setOnCancelListener(d->result.cancel());
        if(confirm)builder.setNegativeButton("انصراف",(d,x)->result.cancel());
        AlertDialog dialog=builder.create();dialog.show();dialog.getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setTextColor(Color.rgb(49,94,251));
    }
    private void cleanup(){
        File[] dirs=NativeUploadWorker.root(this).listFiles();if(dirs==null)return;
        long before=System.currentTimeMillis()-24L*60*60*1000;
        for(File d:dirs)try{
            if(d.lastModified()>before)continue;
            WorkInfo info=work.getWorkInfoById(UploadPolicy.id(d.getName())).get(5,TimeUnit.SECONDS);
            if(info==null||info.getState().isFinished())NativeUploadWorker.remove(d);
        }catch(Exception ignored){}
    }
    private void handle(String data,JavaScriptReplyProxy reply){
        JSONObject result=new JSONObject();String req="";
        try{
            JSONObject m=new JSONObject(data);req=m.getString("request");String op=m.getString("op");
            if(op.equals("hello")){result.put("available",bridgeEnabled&&nativeEnabled);result.put("orderQueue",true);}
            else if(op.startsWith("order-")){result=orders.handle(op,m);}
            else{
                UUID id=UploadPolicy.id(m.getString("id"));String key=id.toString();
                File dir=new File(NativeUploadWorker.root(this),key),photo=new File(dir,"photo.bin"),meta=new File(dir,"request.json");
                switch(op){
                    case "begin":{
                        if(!bridgeEnabled||!nativeEnabled||staging.size()>=4)throw new IOException("native_busy");
                        String url=m.getString("url"),type=UploadPolicy.contentType(m.optString("type"));long size=m.getLong("size");
                        if(!UploadPolicy.signedStorage(url)||size<=0||size>MAX_FILE||dir.exists())throw new IOException("invalid_upload");
                        if(getNoBackupFilesDir().getUsableSpace()<size+32L*1024*1024)throw new IOException("storage_full");
                        if(!dir.mkdirs())throw new IOException("stage_failed");
                        JSONObject r=new JSONObject();r.put("url",url);r.put("type",type);r.put("size",size);
                        try(FileOutputStream out=new FileOutputStream(meta)){out.write(r.toString().getBytes(StandardCharsets.UTF_8));}
                        if(!photo.createNewFile())throw new IOException("stage_failed");
                        staging.add(key);break;
                    }
                    case "chunk":{
                        if(!staging.contains(key))throw new IOException("stage_missing");
                        long offset=m.getLong("offset");byte[] bytes=Base64.decode(m.getString("bytes"),Base64.DEFAULT);
                        if(bytes.length<=0||bytes.length>CHUNK||photo.length()!=offset||offset+bytes.length>MAX_FILE)throw new IOException("invalid_chunk");
                        try(FileOutputStream out=new FileOutputStream(photo,true)){out.write(bytes);}break;
                    }
                    case "commit":{
                        if(!staging.contains(key))throw new IOException("stage_missing");
                        JSONObject r=new JSONObject(new String(java.nio.file.Files.readAllBytes(meta.toPath()),StandardCharsets.UTF_8));
                        if(photo.length()!=r.getLong("size"))throw new IOException("incomplete_stage");
                        OneTimeWorkRequest job=new OneTimeWorkRequest.Builder(NativeUploadWorker.class)
                            .setId(id).setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build();
                        work.enqueue(job).getResult().get(10,TimeUnit.SECONDS);staging.remove(key);break;
                    }
                    case "status":{
                        WorkInfo info=work.getWorkInfoById(id).get(5,TimeUnit.SECONDS);
                        if(info==null)throw new IOException("job_missing");
                        result.put("state",info.getState().name());result.put("done",info.getProgress().getLong("done",0));
                        result.put("http",info.getOutputData().getInt("http",0));break;
                    }
                    case "cancel":{
                        if(staging.remove(key)){NativeUploadWorker.remove(dir);}
                        else{work.cancelWorkById(id).getResult().get(5,TimeUnit.SECONDS);}
                        break;
                    }
                    default:throw new IOException("invalid_action");
                }
            }
            result.put("ok",true);
        }catch(Exception e){try{result.put("ok",false);result.put("error","native_transfer_failed");}catch(Exception ignored){}}
        try{result.put("request",req);}catch(Exception ignored){}
        String response=result.toString();runOnUiThread(()->{try{reply.postMessage(response);}catch(Exception ignored){}});
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=PICK||chooser==null)return;
        ArrayList<Uri> uris=new ArrayList<>();
        if(result==RESULT_OK&&data!=null){
            ClipData clips=data.getClipData();if(clips!=null)for(int j=0;j<clips.getItemCount();j++)uris.add(clips.getItemAt(j).getUri());
            else if(data.getData()!=null)uris.add(data.getData());
        }
        chooser.onReceiveValue(uris.isEmpty()?null:uris.toArray(new Uri[0]));chooser=null;
        if(BuildConfig.BAZAAR&&!uris.isEmpty())requestUploadNotifications();
    }
    private void requestUploadNotifications(){
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED&&!getPreferences(MODE_PRIVATE).getBoolean("upload_notice_requested",false)){
            getPreferences(MODE_PRIVATE).edit().putBoolean("upload_notice_requested",true).apply();requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},101);
        }
    }
    @Override protected void onStop(){if(BuildConfig.BAZAAR&&web!=null)web.clearCache(true);super.onStop();}
    @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);if(web!=null)web.saveState(b);}
    @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onDestroy(){if(chooser!=null)chooser.onReceiveValue(null);uiHandler.removeCallbacksAndMessages(null);if(networkCallback!=null)try{((android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(networkCallback);}catch(Exception ignored){}io.shutdown();if(bundledUi!=null)bundledUi.close();if(web!=null)web.destroy();super.onDestroy();}
}
