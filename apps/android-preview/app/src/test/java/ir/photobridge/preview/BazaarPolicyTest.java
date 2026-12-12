package ir.photobridge.preview;
import org.junit.Test;
import static org.junit.Assert.*;
public class BazaarPolicyTest {
 @Test public void disallowsDirectDistribution(){
  assertTrue(BazaarPolicy.blockedDownload("https://photobridge.ir/android/latest.json"));
  assertTrue(BazaarPolicy.blockedDownload("https://photobridge.ir/android/PhotoBridge.apk"));
  assertTrue(BazaarPolicy.blockedDownload("https://myket.ir/app/ir.photobridge.preview"));
  assertFalse(BazaarPolicy.blockedDownload("https://cafebazaar.ir/app/ir.photobridge.preview"));
  assertFalse(BazaarPolicy.blockedDownload("https://photobridge.ir/photographer/orders"));
  assertFalse(BazaarPolicy.blockedDownload("https://files.photobridge.ir/order/photo.jpg"));
 }
}