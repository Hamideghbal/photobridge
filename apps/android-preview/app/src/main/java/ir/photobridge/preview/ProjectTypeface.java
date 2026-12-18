package ir.photobridge.preview;

import android.app.AlertDialog;
import android.content.Context;
import android.graphics.Typeface;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

/** Native dialogs use the same Vazirmatn variable font as the web UI. */
final class ProjectTypeface {
    private static volatile Typeface base;
    private ProjectTypeface() {}
    private static Typeface font(Context c) {
        Typeface current=base;
        if(current!=null)return current;
        synchronized(ProjectTypeface.class){
            if(base==null){try{base=Typeface.createFromAsset(c.getAssets(),"fonts/photobridge-vazirmatn.ttf");}
                catch(RuntimeException unavailable){base=Typeface.DEFAULT;}}
            return base;
        }
    }
    static void apply(View view) {
        if(view instanceof TextView){
            TextView t=(TextView)view;
            Typeface existing=t.getTypeface();
            int style=existing==null?Typeface.NORMAL:existing.getStyle();
            Typeface face=font(t.getContext());
            t.setTypeface(Typeface.create(face,style));
            if(Build.VERSION.SDK_INT>=28)t.setFontVariationSettings((style&Typeface.BOLD)!=0?"'wght' 700":"'wght' 400");
        }
        if(view instanceof ViewGroup){ViewGroup group=(ViewGroup)view;for(int i=0;i<group.getChildCount();i++)apply(group.getChildAt(i));}
    }
    static void apply(AlertDialog d){if(d.getWindow()!=null){View decor=d.getWindow().getDecorView();decor.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);apply(decor);}}
}
