package ir.photobridge.preview;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Explicit, versioned consent before account WebView creation. */
final class PrivacyNotice {
    private static final String PREF="pb_privacy",VERSION="bazaar-2026-12-12-v1";
    private static final String POLICY="فوتوبریج ابزار حرفه‌ای مدیریت سفارش چاپ عکس، آلبوم و تجهیزات عکاسی است.\n\n"
      +"اطلاعات دریافتی: نام، شماره همراه، اطلاعات حساب و همکاری، اطلاعات سفارش و فاکتور، نشانی و اطلاعات تماس در صورت ثبت سفارش، عکس‌ها و فایل‌هایی که خودتان انتخاب می‌کنید، سوابق پرداخت و اطلاعات فنی لازم برای رفع خطا.\n\n"
      +"هدف استفاده: احراز هویت، ارتباط با طرف سفارش، ثبت و پردازش سفارش، نمایش وضعیت و امور مالی، ارسال اعلان مرتبط و پشتیبانی. شماره همراه ممکن است برای ورود و پیامک وضعیت سفارش یا دعوت همکاری استفاده شود.\n\n"
      +"اشتراک‌گذاری: اطلاعات لازم برای انجام سفارش در اختیار لابراتوار، فروشگاه یا عکاس مرتبط با همان سفارش قرار می‌گیرد. ارائه‌دهندگان میزبانی، ذخیره فایل، پیامک و پرداخت در حد لازم برای ارائه خدمت به اطلاعات مرتبط دسترسی دارند. پرداخت اینترنتی خدمات فیزیکی باید در درگاه امن و خارج از برنامه انجام شود.\n\n"
      +"ارسال عکس: فقط عکس‌ها و فایل‌هایی که انتخاب می‌کنید برای سفارش ارسال می‌شوند. ارسال ممکن است پس از رفتن برنامه به پس‌زمینه ادامه یابد؛ اعلان پیشرفت و توقف انتقال در اختیار شماست. فایل‌های موقت سفارش ممکن است تا تکمیل یا توقف پردازش در فضای خصوصی برنامه باقی بمانند.\n\n"
      +"حفاظت: ارتباط برنامه با سرور از HTTPS استفاده می‌کند. نسخه بازار اطلاعات شخصی سفارش‌ها را برای مشاهده آفلاین در حافظه محلی اختصاصی این قابلیت ذخیره نمی‌کند؛ رابط و منابع عمومی برنامه داخل دستگاه باقی می‌مانند. ورود، ثبت سفارش و دریافت اطلاعات حساب نیازمند اینترنت است.\n\n"
      +"دسترسی‌ها: انتخاب فایل از طریق انتخابگر اندروید انجام می‌شود. مجوز اعلان برای اطلاع از پیشرفت ارسال اختیاری است. برنامه به دفترچه تلفن، پیامک یا موقعیت مکانی دستگاه برای این کار نیاز ندارد.\n\n"
      +"درخواست دسترسی، اصلاح یا حذف اطلاعات: از طریق پشتیبانی فوتوبریج در photobridge.ir یا مسئول حساب سازمانی خود اقدام کنید. اطلاعات سفارش و حسابداری ممکن است برای انجام تعهدات و الزامات قانونی لازم نگهداری شود.\n\n"
      +"با انتخاب «می‌پذیرم و ادامه می‌دهم»، با پردازش اطلاعات لازم برای خدمات توضیح‌داده‌شده موافقت می‌کنید. در صورت عدم پذیرش، برنامه حساب شما را باز نمی‌کند.";
    private PrivacyNotice(){}
    static boolean accepted(Context c){return VERSION.equals(c.getSharedPreferences(PREF,Context.MODE_PRIVATE).getString("accepted",""));}
    private static ScrollView content(Activity a){
        ScrollView scroll=new ScrollView(a);LinearLayout panel=new LinearLayout(a);panel.setOrientation(LinearLayout.VERTICAL);panel.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        int p=(int)(20*a.getResources().getDisplayMetrics().density);panel.setPadding(p,p,p,p);
        TextView text=new TextView(a);text.setText(POLICY);text.setTextSize(15);text.setTextColor(Color.rgb(33,45,65));text.setGravity(Gravity.RIGHT);text.setTextDirection(View.TEXT_DIRECTION_RTL);text.setLineSpacing(0,1.25f);panel.addView(text);scroll.addView(panel);return scroll;
    }
    static void request(Activity a,Runnable next){
        AlertDialog d=new AlertDialog.Builder(a).setTitle("حریم خصوصی فوتوبریج").setView(content(a)).setCancelable(false)
            .setPositiveButton("می‌پذیرم و ادامه می‌دهم",(x,w)->{if(a.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit().putString("accepted",VERSION).commit())next.run();else a.finish();})
            .setNegativeButton("نمی‌پذیرم",(x,w)->a.finish()).create();
        d.show();d.getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
    }
    static void show(Activity a){AlertDialog d=new AlertDialog.Builder(a).setTitle("حریم خصوصی فوتوبریج").setView(content(a)).setPositiveButton("بستن",null).create();d.show();d.getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);}
}