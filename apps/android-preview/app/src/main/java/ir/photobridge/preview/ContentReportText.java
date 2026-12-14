package ir.photobridge.preview;

final class ContentReportText {
    private ContentReportText(){}
    static String supportEmail(String raw){
        String value=raw==null?"":raw.trim();
        return value.length()<=160&&value.matches("[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,63}")?value:"";
    }
    static String clean(String raw,int max){
        String s=raw==null?"":raw.trim();
        if(s.length()>max)throw new IllegalArgumentException("report_too_long");
        return s;
    }
    static String body(String category,String reference,String details){
        String c=clean(category,100),r=clean(reference,160),d=clean(details,2000);
        if(c.isEmpty()||d.isEmpty())throw new IllegalArgumentException("report_required");
        return "نوع گزارش: "+c+"\nشناسه یا نام محتوا: "+(r.isEmpty()?"ذکر نشده":r)+"\nشرح گزارش:\n"+d+"\n\nارسال از نسخه بازار فوتوبریج";
    }
}
