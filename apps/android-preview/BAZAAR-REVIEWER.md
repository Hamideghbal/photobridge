# Reviewer handoff — NOT yet provisioned
1. Create dedicated non-admin reviewer identities with synthetic customer, lab and shop data. Do not reuse the existing admin impersonation test-session route; it grants an actual lab-admin session.
2. Scope the reviewer to a demo lab/shop and sample photographer. Verify no real records appear in directory searches, orders, galleries, finance, notifications, downloads or archive.
3. Populate sample print/album/rental orders and synthetic images with permission for distribution. Disable actual fulfillment and external customer SMS for the demo environment; verify no real bank charges.
4. Verify a review login method that does not require the reviewer to receive SMS on the owner's phone. Supply credentials only in the private Bazaar reviewer field, never in Git or the application. Time-limit credentials to the review and rotate them afterward.
5. Test clean install and update, privacy accept/reject, each advertised role, gallery unlock, file selection/upload/cancel/resume, logout, offline restrictions, content-report email draft/receipt, physical checkout and return, blocked digital top-ups, and accessibility on supported devices.
6. If some functionality is intentionally excluded from the review candidate, describe it accurately rather than giving reviewer a special bypass.
7. Do not submit until the required billing, moderation, data handling, licensing and device tests are signed off.
