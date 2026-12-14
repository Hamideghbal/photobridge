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
 @Test public void restrictsKnownDigitalPurchasesButNotPhysicalOrders(){
  String origin="https://photobridge.ir";
  for(String p:new String[]{
   "/api/rental/subscription/zibal/request","/api/rental/subscription/renewals",
   "/api/lab/subscription/zibal/request","/api/lab/subscription/renewals/presign",
   "/api/lab/services-wallet/zibal/request","/api/lab/services-wallet/topups",
   "/api/customer/services-wallet/zibal/request","/api/rental/sms-wallet/zibal/request",
   "/api/public/ai/orders/example/payment","/api/public/ai/orders/example/upgrade-original/payment"}){
   assertTrue(p,BazaarPolicy.blockedDigitalPurchase(origin+p+"?x=1","POST"));
   assertFalse(p,BazaarPolicy.blockedDigitalPurchase(origin+p,"GET"));
  }
  for(String p:new String[]{
   "/api/customer/orders/12345678-1234-1234-1234-123456789012/zibal",
   "/api/customer/equipment-rental/bookings/12345678-1234-1234-1234-123456789012/pay",
   "/api/customer/equipment-rental/production-checkout",
   "/api/customer/equipment-rental/sale-cart-checkout",
   "/api/lab/finance/payments","/api/customer/album-design/checkout/pay"}){
   assertFalse(p,BazaarPolicy.blockedDigitalPurchase(origin+p,"POST"));
  }
  assertFalse(BazaarPolicy.blockedDigitalPurchase("https://photobridge.ir.evil.example/api/lab/subscription/zibal/request","POST"));
  assertFalse(BazaarPolicy.blockedDigitalPurchase("http://photobridge.ir/api/lab/subscription/zibal/request","POST"));
  assertFalse(BazaarPolicy.blockedDigitalPurchase("https://photobridge.ir:444/api/lab/subscription/zibal/request","POST"));
 }
}