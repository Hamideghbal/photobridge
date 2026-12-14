package ir.photobridge.preview;
import org.junit.Test;
import static org.junit.Assert.*;
public class UploadPolicyTest {
    private static final String Q="?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=abc123";
    @Test public void restrictNativeDestination(){
        assertTrue(UploadPolicy.signedStorage("https://files.photobridge.ir/private/photo.jpg"+Q));
        assertFalse(UploadPolicy.signedStorage("http://files.photobridge.ir/private/photo.jpg"+Q));
        assertFalse(UploadPolicy.signedStorage("https://files.photobridge.ir.evil.test/private/photo.jpg"+Q));
        assertFalse(UploadPolicy.signedStorage("https://files.photobridge.ir@evil.test/private/photo.jpg"+Q));
        assertFalse(UploadPolicy.signedStorage("https://files.photobridge.ir/private/photo.jpg"));
        assertFalse(UploadPolicy.signedStorage("https://files.photobridge.ir:444/private/photo.jpg"+Q));
    }
    @Test public void scopeBridgeToExactOrigin(){
        assertTrue(UploadPolicy.trustedPage("https://photobridge.ir/photographer/orders"));
        assertFalse(UploadPolicy.trustedPage("https://photobridge.ir.evil.test/"));
        assertFalse(UploadPolicy.trustedPage("http://photobridge.ir/"));
        assertFalse(UploadPolicy.trustedPage("https://photobridge.ir:444/"));
    }
    @Test public void rejectsHeaderInjection(){
        assertEquals("image/jpeg",UploadPolicy.contentType("image/jpeg"));
        try{UploadPolicy.contentType("image/jpeg\r\nAuthorization: secret");fail();}catch(IllegalArgumentException expected){}
    }
}
