package ir.photobridge.preview;
import org.junit.Test;
import static org.junit.Assert.*;
public class ContentReportTextTest {
 @Test public void validatesEmail(){
  assertEquals("support@example.com",ContentReportText.supportEmail(" support@example.com "));
  assertEquals("",ContentReportText.supportEmail("support@example.com?bcc=other@example.com"));
  assertEquals("",ContentReportText.supportEmail("support@example.com\nother@example.com"));
 }
 @Test public void includesOnlyExplicitInput(){
  String body=ContentReportText.body("نقض حریم خصوصی","","شرح آزمایشی");
  assertTrue(body.contains("شرح آزمایشی"));assertTrue(body.contains("ذکر نشده"));
 }
 @Test(expected=IllegalArgumentException.class) public void requiresDetails(){ContentReportText.body("سایر",""," ");}
 @Test(expected=IllegalArgumentException.class) public void rejectsOversize(){ContentReportText.body("سایر","","x".repeat(2001));}
}
