package ir.photobridge.preview;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
final class NoticeUi {
    private NoticeUi(){}
    static NotificationCompat.Builder apply(Context c,NotificationCompat.Builder b,String title,String message,boolean ongoing,int percent,boolean indeterminate){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.notification_rtl);
        v.setTextViewText(R.id.notice_title,"\u200F"+title);
        v.setTextViewText(R.id.notice_body,"\u200F"+message);
        v.setViewVisibility(R.id.notice_progress,ongoing?View.VISIBLE:View.GONE);
        if(ongoing)v.setProgressBar(R.id.notice_progress,100,Math.max(0,Math.min(100,percent)),indeterminate);
        return b.setStyle(new NotificationCompat.DecoratedCustomViewStyle()).setCustomContentView(v).setCustomBigContentView(v);
    }
}
