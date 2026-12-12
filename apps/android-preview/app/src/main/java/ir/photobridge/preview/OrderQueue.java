package ir.photobridge.preview;

import android.content.Context;
import android.util.Base64;
import androidx.work.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.json.*;

final class OrderQueue {
    private final Context context;
    private final WorkManager work;
    private final Set<String> staging=new HashSet<>();
    private static final long MAX_FILE=512L*1024*1024;
    OrderQueue(Context c){context=c.getApplicationContext();work=WorkManager.getInstance(context);}
    static File root(Context c){return new File(c.getNoBackupFilesDir(),"native-orders-v2");}
    static File dir(Context c,String id){return new File(root(c),UploadPolicy.id(id).toString());}
    static String name(String id){return "pb-print-order-"+UploadPolicy.id(id);}
    static JSONObject read(File f)throws Exception{return new JSONObject(new String(java.nio.file.Files.readAllBytes(f.toPath()),StandardCharsets.UTF_8));}
    static void write(File f,JSONObject value)throws Exception{
        File tmp=new File(f.getParentFile(),f.getName()+".tmp");
        try(FileOutputStream out=new FileOutputStream(tmp)){out.write(value.toString().getBytes(StandardCharsets.UTF_8));out.getFD().sync();}
        if(!tmp.renameTo(f))throw new IOException("checkpoint_failed");
    }
    private WorkInfo current(String id)throws Exception{
        String raw=context.getSharedPreferences("pb_order_jobs",0).getString(id,"");
        return raw.isEmpty()?null:work.getWorkInfoById(UUID.fromString(raw)).get(5,TimeUnit.SECONDS);
    }
    private boolean active(WorkInfo w){return w!=null&&!w.getState().isFinished();}
    private JSONObject manifest(File d)throws Exception{return read(new File(d,"manifest.json"));}
    JSONObject handle(String op,JSONObject m)throws Exception{
        String id=UploadPolicy.id(m.getString("id")).toString();File d=dir(context,id);
        JSONObject out=new JSONObject();WorkInfo existing=current(id);
        switch(op){
            case "order-status":{
                if(existing==null){out.put("state","MISSING");break;}
                out.put("state",existing.getState().name());out.put("percent",existing.getProgress().getInt("percent",0));
                out.put("error",existing.getOutputData().getString("error"));break;
            }
            case "order-begin":{
                if(active(existing)){out.put("state","ACTIVE");break;}
                if(existing!=null&&existing.getState()==WorkInfo.State.SUCCEEDED){out.put("state","SUCCEEDED");break;}
                if(staging.size()>=2&&!staging.contains(id))throw new IOException("native_busy");
                JSONObject plan=m.getJSONObject("manifest");
                UploadPolicy.id(plan.getString("owner"));UploadPolicy.id(plan.getString("lab"));
                if(!id.equals(plan.getString("id")))throw new IOException("order_mismatch");
                JSONArray photos=plan.getJSONArray("files");
                if(photos.length()==0||photos.length()>5000)throw new IOException("invalid_file_count");
                long total=0;Set<String> ids=new HashSet<>();
                for(int i=0;i<photos.length();i++){
                    JSONObject f=photos.getJSONObject(i);String file=UploadPolicy.id(f.getString("id")).toString();
                    long size=f.getLong("size");
                    if(!ids.add(file)||size<=0||size>MAX_FILE||!f.getString("checksum").matches("[a-f0-9]{64}"))throw new IOException("invalid_file");
                    if(!f.optBoolean("done"))total=Math.addExact(total,size);
                }
                if(context.getNoBackupFilesDir().getUsableSpace()<total+32L*1024*1024)throw new IOException("storage_full");
                if(d.exists())NativeUploadWorker.remove(d);
                if(!d.mkdirs())throw new IOException("stage_failed");
                write(new File(d,"manifest.json"),plan);staging.add(id);out.put("state","STAGING");break;
            }
            case "order-chunk":{
                if(!staging.contains(id))throw new IOException("stage_missing");
                String file=UploadPolicy.id(m.getString("file")).toString();JSONArray photos=manifest(d).getJSONArray("files");
                JSONObject spec=null;for(int i=0;i<photos.length();i++)if(file.equals(photos.getJSONObject(i).getString("id")))spec=photos.getJSONObject(i);
                if(spec==null||spec.optBoolean("done"))throw new IOException("invalid_file");
                File dest=new File(d,file+".bin");byte[] bytes=Base64.decode(m.getString("bytes"),Base64.DEFAULT);
                long offset=m.getLong("offset");if(bytes.length==0||bytes.length>256*1024||dest.length()!=offset||offset+bytes.length>spec.getLong("size"))throw new IOException("invalid_chunk");
                try(FileOutputStream stream=new FileOutputStream(dest,true)){stream.write(bytes);}break;
            }
            case "order-commit":{
                if(active(existing)){out.put("state","ACTIVE");break;}
                if(!staging.contains(id))throw new IOException("stage_missing");
                JSONArray photos=manifest(d).getJSONArray("files");
                for(int i=0;i<photos.length();i++){
                    JSONObject f=photos.getJSONObject(i);if(!f.optBoolean("done")&&new File(d,f.getString("id")+".bin").length()!=f.getLong("size"))throw new IOException("incomplete_stage");
                }
                OneTimeWorkRequest job=new OneTimeWorkRequest.Builder(OrderUploadWorker.class)
                    .setInputData(new Data.Builder().putString("order",id).build())
                    .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL,30,TimeUnit.SECONDS).build();
                context.getSharedPreferences("pb_order_jobs",0).edit().putString(id,job.getId().toString()).commit();
                work.enqueueUniqueWork(name(id),ExistingWorkPolicy.KEEP,job).getResult().get(10,TimeUnit.SECONDS);
                staging.remove(id);out.put("state","ACTIVE");break;
            }
            case "order-cancel":{
                if(staging.remove(id))NativeUploadWorker.remove(d);
                // Do not remove active bytes while the worker is stopping.
                if(active(existing))work.cancelUniqueWork(name(id)).getResult().get(5,TimeUnit.SECONDS);
                break;
            }
            default:throw new IOException("invalid_order_action");
        }
        return out;
    }
}
