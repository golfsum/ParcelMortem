# ParcelMortem

Official pre-launch landing page for ParcelMortem by ND SOFT LLC.

The website contains no gameplay footage or screenshots. The parcel artwork is an original CSS illustration, not game footage. Once a Steam store URL exists, update the release section and add an official wishlist link.

## Steam notification list

The form stores explicit opt-in email addresses for a single Steam announcement. It does not send mail or verify email ownership yet. A Vercel serverless function at /api/waitlist writes to the dedicated Spark-plan Firebase project `parcelmortem` in Cloud Firestore (default database). No Firebase user authentication or public list endpoint is needed. Set the server-only sensitive environment variable `FIRESTORE_WAITLIST_GATE` to the provisioned 64-character hex secret; never expose it in client code, logs, or Git. The deployed rules permit gated create/delete only, with strict document validation; all reads and updates are denied to unauthenticated clients. Email IDs are keyed hashes for deduplication. Each new registration receives a signed removal link.

In the Firebase console, use Firestore Database > Data to review the `steamWaitlist` collection and the `subscribers` subcollection under its gated parent. Only authorized project owners should view subscriber data. Keep the announcement limited to the opted-in Steam store notification; configure an email sender and appropriate unsubscribe handling before sending. Remove subscriber records when no longer needed. The server's rate limit is best-effort per instance; if traffic grows, add a durable abuse-control solution.

## Local preview

Run `python3 -m http.server 8000` for static preview (not the API). Production signup is served by the Vercel project. No paid Firebase services are enabled.
