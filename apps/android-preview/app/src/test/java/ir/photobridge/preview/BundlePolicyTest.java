package ir.photobridge.preview;
import org.junit.Test;
import static org.junit.Assert.*;
public class BundlePolicyTest {
 @Test public void onlyPublicStaticFiles(){
  assertTrue(BundlePolicy.allowedPath("/assets/index-UIRefine-v655-r84.js"));
  assertTrue(BundlePolicy.allowedPath("/photobridge-icon.png"));
  for(String p:new String[]{"/api/session.js","/uploads/photo.png","/lab-desktop-ui/index.js","/desktop-ui/a.css","/photographer/login","/index.html","/private/../a.js","//bad.js","/a%2fb.js"})assertFalse(p,BundlePolicy.allowedPath(p));
 }
}
