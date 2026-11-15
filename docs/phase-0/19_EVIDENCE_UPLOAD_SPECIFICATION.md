# 19. Evidence Upload Specification & Cloudflare R2 Architecture

> **Phase:** 0.1 — Evidence Upload & Verification Architecture  
> **Date:** November 2026  
> **Status:** Implementation-Ready  
> **Target:** Cloudflare R2 & Flutter Mobile Evidence Engine  

---

## 1. Overview & Media Types

The Smart Electoral Results System V2 captures two mandatory forms of physical evidence at every polling station:
1. **Official Form EC8A Result Sheet Photo:** Single high-resolution JPEG image (typically 2MB–8MB).
2. **Official Declaration & Testimonial Video:** Continuous MP4 video recording where the presiding officer reads out the declared scores (up to 10 minutes duration, typically 40MB–150MB).

Direct client-to-R2 upload via presigned URLs is required so that the Cloudflare Worker does not proxy heavy binary payloads, preventing CPU exhaustion and timeout limits.

---

## 2. Upload Protocols

```mermaid
sequenceDiagram
    autonumber
    participant App as Flutter Mobile App
    participant Worker as Cloudflare Worker V2
    participant D1 as Cloudflare D1
    participant R2 as Cloudflare R2 Storage

    Note over App,R2: Protocol A: Single Presigned PUT (EC8A Photo <= 10MB)
    App->>Worker: POST /api/v2/evidence/grants (Photo metadata, size, sha256)
    Worker->>D1: Insert evidence_upload_sessions (Status: granted, TTL: 15m)
    Worker-->>App: 200 OK (Presigned PUT URL, objectKey)
    App->>R2: PUT /objectKey (Binary JPEG with Content-Length & SHA-256)
    R2-->>App: 200 OK (ETag returned)

    Note over App,R2: Protocol B: S3 Multipart Upload (Declaration Video > 10MB)
    App->>Worker: POST /api/v2/evidence/multipart/init (Video metadata, totalBytes, mimeType)
    Worker->>R2: S3 CreateMultipartUpload
    R2-->>Worker: uploadId
    Worker->>D1: Insert evidence_upload_sessions & evidence_multipart_parts
    Worker-->>App: 200 OK (uploadId, partSize: 5MB, presignedPartUrls[])
    
    loop For Each 5MB Part
        App->>R2: PUT /objectKey?partNumber=N&uploadId=... (Part binary)
        R2-->>App: 200 OK (Part ETag)
    end
    
    App->>Worker: POST /api/v2/evidence/multipart/complete (uploadId, parts: [{partNumber, etag}])
    Worker->>R2: S3 CompleteMultipartUpload
    R2-->>Worker: Final object ETag & Location
    Worker->>D1: Update session (Status: verified)
    Worker-->>App: 200 OK (Verified evidence object key)
```

---

## 3. Multipart Video Upload Specification (10-Minute Declarations)

### 3.1 Upload Parameters
- **Chunk Size:** Fixed at **5 Megabytes (5,242,880 bytes)** except for the final part.
- **Maximum Parts:** 30 parts (supporting up to 150MB video files).
- **Concurrency:** Maximum 2 concurrent part uploads from mobile client to prevent connection stalling on 2G/3G networks.
- **Grant TTL:** 60 minutes for multipart sessions.

### 3.2 Resilience & Chunk-Level Retry Protocol
- If a network dropout occurs while uploading part $N$, only part $N$ is retried. Successfully uploaded parts $1 \dots N-1$ remain durably in R2.
- Upon app restart or reconnection, the mobile app queries `GET /api/v2/evidence/multipart/{uploadId}/parts` to discover which parts have already been received by R2, resuming only missing chunks.

### 3.3 Abandoned Upload Cleanup
Cloudflare R2 provides bucket lifecycle policies to automatically abort incomplete multipart uploads after 7 days, preventing orphaned chunk storage accrual. In addition, a daily Cloudflare Cron Trigger purges expired `evidence_upload_sessions` where `status = 'abandoned'`.

---

## 4. Metadata Integrity: Captured vs Independently Verified Evidence

A critical security principle in V2 is distinguishing between **client-reported metadata** and **independently verified cryptographic evidence**.

| Evidence Attribute | Source | Verification Level | Evidentiary Weight |
|---|---|---|---|
| **Form EC8A Physical Photo** | Camera hardware | High (Binary R2 object with SHA-256) | Authoritative legal record of signed sheet |
| **Declaration Video Recording** | Camera/Microscope | High (Audio-visual testimony of presiding officer) | Corroborating physical proof of oral announcement |
| **SHA-256 Hash Digest** | Computed on device & verified by R2 | Indisputable (Cryptographic hash) | Proves binary has not suffered bit-rot or alteration |
| **R2 ETag & Object Version** | Cloudflare R2 | Indisputable (Server-enforced object lock) | Guarantees exact object persistence |
| **GPS Latitude / Longitude** | Device GNSS Sensor | Moderate (Captured client metadata) | Indicators of station proximity; subject to hardware drift or spoofing |
| **Burned-In Watermark** | Flutter Image Canvas | Moderate (Pixel transformation) | Visual convenience; does not prove origin independently |
| **Device Timestamp** | System Clock | Low / Moderate (Client timestamp) | Reference point; validated against Cloudflare Edge TLS handshake time |
| **Staff Identity & Credentials** | Cloudflare Auth (JWT) | High (Authenticated bearer session) | Binds physical evidence to licensed staff member |

---

## 5. Evidence Access Control & Redaction

1. **Storage Bucket Isolation:** Evidence is stored in private Cloudflare R2 bucket `electoral-evidence-v2`. Public direct bucket access is completely disabled.
2. **Read Access:** Collation Officers and Administrators view evidence via short-lived (15-minute) signed `GET` URLs generated by the Worker after validating the user's geographic role.
3. **Public Redaction:** On the unauthenticated Public Results Platform, only the certified Form EC8A photo is published. Declaration videos containing officer faces and audio are restricted to accredited election monitors and electoral dispute tribunals.
