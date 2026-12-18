package ir.photobridge.preview;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.text.InputFilter;
import android.view.View;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

final class ContentReport {
    private ContentReport(){}
    private static String contact() throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL("https://photobridge.ir/api/public/contact").openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(7000);c.setReadTimeout(7000);
        c.setRequestProperty("Accept","application/json");c.setUseCaches(false);
        try{
            if(c.getResponseCode()!=200)return "";
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[2048];int n;
                while((n=in.read(buf))!=-1){if(out.size()+n>32768)return "";out.write(buf,0,n);}
                JSONObject settings=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8)).optJSONObject("settings");
                if(settings==null||!settings.optBoolean("enabled",false))return "";
                JSONObject email=settings.optJSONObject("email");
                return email!=null&&email.optBoolean("enabled",false)?ContentReportText.supportEmail(email.optString("value","")):"";
            }
        }finally{c.disconnect();}
    }
    static void show(Activity a){
        if(a.isFinishing()||a.isDestroyed())return;
        LinearLayout form=new LinearLayout(a);form.setOrientation(LinearLayout.VERTICAL);form.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        int p=(int)(18*a.getResources().getDisplayMetrics().density);form.setPadding(p,p,p,p);
        TextView info=new TextView(a);info.setText("گزارش برای پشتیبانی فوتوبریج از طریق برنامه ایمیل شما آماده می‌شود. هیچ عکس، رمز، کد ورود، لینک خصوصی یا اطلاعات حساب به صورت خودکار ارسال نمی‌شود. لطفاً این اطلاعات را هم در متن وارد نکنید.");
        form.addView(info);
        Spinner category=new Spinner(a);
        String[] options={"محتوای نامناسب","نقض حریم خصوصی یا حقوق تصویر","آزار یا توهین","محتوای غیرقانونی","سایر موارد"};
        ArrayAdapter<String> adapter=new ArrayAdapter<String>(a,android.R.layout.simple_spinner_item,options){
            @Override public View getView(int position,View convertView,android.view.ViewGroup parent){
                View v=super.getView(position,convertView,parent);ProjectTypeface.apply(v);return v;
            }
            @Override public View getDropDownView(int position,View convertView,android.view.ViewGroup parent){
                View v=super.getDropDownView(position,convertView,parent);ProjectTypeface.apply(v);return v;
            }
        };
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);category.setAdapter(adapter);form.addView(category);
        EditText reference=new EditText(a);reference.setHint("نام یا شناسه غیرمحرمانه محتوا (اختیاری)");reference.setSingleLine(true);reference.setFilters(new InputFilter[]{new InputFilter.LengthFilter(160)});form.addView(reference);
        EditText details=new EditText(a);details.setHint("شرح مشکل (ضروری)");details.setMinLines(3);details.setGravity(android.view.Gravity.TOP|android.view.Gravity.RIGHT);details.setFilters(new InputFilter[]{new InputFilter.LengthFilter(2000)});form.addView(details);
        TextView status=new TextView(a);form.addView(status);
        ScrollView scroll=new ScrollView(a);scroll.addView(form);
        AlertDialog d=new AlertDialog.Builder(a).setTitle("گزارش محتوای نامناسب").setView(scroll).setNegativeButton("انصراف",null).setPositiveButton("آماده‌سازی ایمیل",null).create();
        d.show();ProjectTypeface.apply(d);
        Button submit=d.getButton(AlertDialog.BUTTON_POSITIVE);
        submit.setOnClickListener(v->{
            final String body;
            try{body=ContentReportText.body((String)category.getSelectedItem(),reference.getText().toString(),details.getText().toString());}
            catch(IllegalArgumentException ex){details.setError("لطفاً شرح گزارش را وارد کنید.");return;}
            submit.setEnabled(false);status.setText("در حال دریافت نشانی پشتیبانی…");
            new Thread(()->{
                String found="";try{found=contact();}catch(Exception ignored){}
                final String email=found;
                a.runOnUiThread(()->{
                    if(a.isFinishing()||a.isDestroyed()||!d.isShowing())return;
                    submit.setEnabled(true);
                    if(email.isEmpty()){status.setText("نشانی ایمیل پشتیبانی در دسترس نیست. اتصال اینترنت را بررسی و دوباره امتحان کنید.");return;}
                    Uri uri=Uri.parse("mailto:"+Uri.encode(email,"@")+"?subject="+Uri.encode("گزارش محتوای نامناسب فوتوبریج")+"&body="+Uri.encode(body));
                    try{a.startActivity(new Intent(Intent.ACTION_SENDTO,uri));d.dismiss();}
                    catch(android.content.ActivityNotFoundException ex){status.setText("برنامه ایمیل روی دستگاه پیدا نشد. برای ارسال گزارش به "+email+" مراجعه کنید.");}
                });
            },"pb-content-report-contact").start();
        });
    }
}
