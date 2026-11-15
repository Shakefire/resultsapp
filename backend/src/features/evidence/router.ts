// backend/src/features/evidence/router.ts
// Cloudflare R2 Evidence Management, Secure Ingestion, Integrity Hashing & Authorized Retrieval

import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { isSuperAdmin, hasGeographicAuthority } from '../../middleware/rbac';
import { evidenceFiles } from '../../database/schema/evidence';
import { resultSubmissions } from '../../database/schema/results';

export const evidenceRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// All evidence endpoints require authentication
evidenceRouter.use('*', authMiddleware);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'application/pdf',
]);

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15MB
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getExtension(mimeType: string): string {
  switch (mimeType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'video/mp4':
      return 'mp4';
    case 'video/quicktime':
      return 'mov';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

/**
 * POST /api/v2/evidence/upload
 * Securely uploads evidence file (EC8A sheet photo or declaration video) to Cloudflare R2
 */
evidenceRouter.post('/upload', async (c) => {
  const caller = c.get('user');
  const db = createDb(c.env.DB);

  let fileBuffer: ArrayBuffer | null = null;
  let mimeType = '';
  let evidenceType: 'result_photo' | 'declaration_video' = 'result_photo';
  let contestId: string | null = null;
  let stateCode: string | null = null;
  let lgaCode: string | null = null;
  let wardCode: string | null = null;
  let pollingUnitCode: string | null = null;
  let latitude: number | null = null;
  let longitude: number | null = null;
  let accuracyMeters: number | null = null;
  let durationSeconds: number | null = null;

  const contentType = c.req.header('content-type') || '';

  if (contentType.includes('multipart/form-data')) {
    const formData = await c.req.parseBody();
    const file = formData['file'];

    if (!file || typeof file === 'string') {
      return c.json(
        { success: false, error: { code: 'INVALID_FILE', message: 'Valid evidence file is required in form-data.' } },
        400
      );
    }

    const blob = file as File;
    fileBuffer = await blob.arrayBuffer();
    mimeType = blob.type || (formData['mimeType'] as string) || 'image/jpeg';
    if (formData['evidenceType']) {
      evidenceType = formData['evidenceType'] === 'declaration_video' ? 'declaration_video' : 'result_photo';
    }
    contestId = (formData['contestId'] as string) || null;
    stateCode = (formData['stateCode'] as string)?.trim().toUpperCase() || null;
    lgaCode = (formData['lgaCode'] as string)?.trim() || null;
    wardCode = (formData['wardCode'] as string)?.trim() || null;
    pollingUnitCode = (formData['pollingUnitCode'] as string)?.trim() || null;
    if (formData['latitude']) latitude = Number(formData['latitude']);
    if (formData['longitude']) longitude = Number(formData['longitude']);
    if (formData['accuracyMeters']) accuracyMeters = Number(formData['accuracyMeters']);
    if (formData['durationSeconds']) durationSeconds = Number(formData['durationSeconds']);
  } else if (contentType.includes('application/json')) {
    const body = await c.req.json();
    if (!body.fileBase64) {
      return c.json(
        { success: false, error: { code: 'INVALID_PAYLOAD', message: 'fileBase64 is required for JSON upload.' } },
        400
      );
    }
    const binaryStr = atob(body.fileBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    fileBuffer = bytes.buffer;
    mimeType = body.mimeType || 'image/jpeg';
    evidenceType = body.evidenceType === 'declaration_video' ? 'declaration_video' : 'result_photo';
    contestId = body.contestId || null;
    stateCode = body.stateCode?.trim().toUpperCase() || null;
    lgaCode = body.lgaCode?.trim() || null;
    wardCode = body.wardCode?.trim() || null;
    pollingUnitCode = body.pollingUnitCode?.trim() || null;
    latitude = body.latitude !== undefined ? Number(body.latitude) : null;
    longitude = body.longitude !== undefined ? Number(body.longitude) : null;
    accuracyMeters = body.accuracyMeters !== undefined ? Number(body.accuracyMeters) : null;
    durationSeconds = body.durationSeconds !== undefined ? Number(body.durationSeconds) : null;
  } else {
    // Binary octet stream
    fileBuffer = await c.req.arrayBuffer();
    mimeType = contentType.split(';')[0].trim() || 'image/jpeg';
    evidenceType = c.req.header('X-Evidence-Type') === 'declaration_video' ? 'declaration_video' : 'result_photo';
    contestId = c.req.header('X-Contest-Id') || null;
    stateCode = c.req.header('X-State-Code')?.trim().toUpperCase() || null;
    lgaCode = c.req.header('X-Lga-Code')?.trim() || null;
    wardCode = c.req.header('X-Ward-Code')?.trim() || null;
    pollingUnitCode = c.req.header('X-Polling-Unit-Code')?.trim() || null;
  }

  if (!fileBuffer || fileBuffer.byteLength === 0) {
    return c.json(
      { success: false, error: { code: 'EMPTY_FILE', message: 'Uploaded file cannot be empty.' } },
      400
    );
  }

  // File type validation
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return c.json(
      {
        success: false,
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: `MIME type '${mimeType}' is not supported. Allowed types: ${Array.from(ALLOWED_MIME_TYPES).join(', ')}`,
        },
      },
      415
    );
  }

  // Size limit validation
  const maxBytes = mimeType.startsWith('video/') ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (fileBuffer.byteLength > maxBytes) {
    return c.json(
      {
        success: false,
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: `File exceeds maximum allowed size of ${maxBytes / (1024 * 1024)}MB.`,
        },
      },
      413
    );
  }

  // Cryptographic SHA-256 integrity hash
  const hashDigest = await crypto.subtle.digest('SHA-256', fileBuffer);
  const sha256 = toHex(hashDigest);

  // Storage key generation
  const evidenceId = crypto.randomUUID();
  const year = new Date().getFullYear();
  const ext = getExtension(mimeType);
  const objectKey = `evidence/${year}/${contestId || 'general'}/${stateCode || 'XX'}/${lgaCode || 'XX'}/${wardCode || 'XX'}/${pollingUnitCode || 'XX'}/${evidenceId}.${ext}`;

  // Store into Cloudflare R2
  if (!c.env.EVIDENCE || typeof c.env.EVIDENCE.put !== 'function') {
    return c.json(
      { success: false, error: { code: 'R2_UNAVAILABLE', message: 'Evidence storage bucket is not available.' } },
      503
    );
  }

  await c.env.EVIDENCE.put(objectKey, fileBuffer, {
    httpMetadata: { contentType: mimeType },
    customMetadata: {
      sha256,
      uploadedBy: caller.id,
      evidenceType,
    },
  });

  const now = new Date().toISOString();

  // Insert metadata into D1 evidence_files
  await db.insert(evidenceFiles).values({
    id: evidenceId,
    submissionId: null, // Linked later upon result submission
    objectKey,
    evidenceType,
    mimeType,
    fileSizeBytes: fileBuffer.byteLength,
    sha256,
    durationSeconds,
    verificationStatus: 'verified',
    latitude,
    longitude,
    accuracyMeters,
    uploadedBy: caller.id,
    contestId,
    createdAt: now,
  });

  return c.json(
    {
      success: true,
      data: {
        id: evidenceId,
        objectKey,
        sha256,
        fileSizeBytes: fileBuffer.byteLength,
        mimeType,
        evidenceType,
        createdAt: now,
      },
    },
    201
  );
});

/**
 * GET /api/v2/evidence/:id
 * Retrieves evidence metadata with territorial access control
 */
evidenceRouter.get('/:id', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);
  const evidenceId = c.req.param('id');

  const [evidence] = await db
    .select()
    .from(evidenceFiles)
    .where(eq(evidenceFiles.id, evidenceId))
    .limit(1);

  if (!evidence) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Evidence file '${evidenceId}' not found.` } },
      404
    );
  }

  // Authorization check: Super Admin, or uploader, or has territorial jurisdiction over linked submission
  if (!isSuperAdmin(callerAssignments) && evidence.uploadedBy !== caller.id) {
    if (evidence.submissionId) {
      const [submission] = await db
        .select()
        .from(resultSubmissions)
        .where(eq(resultSubmissions.id, evidence.submissionId))
        .limit(1);

      if (
        submission &&
        !hasGeographicAuthority(callerAssignments, {
          stateCode: submission.stateCode,
          lgaCode: submission.lgaCode,
          wardCode: submission.wardCode,
          pollingUnitCode: submission.pollingUnitCode,
        })
      ) {
        return c.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized to access this evidence record.' } },
          403
        );
      }
    }
  }

  return c.json({
    success: true,
    data: evidence,
  });
});

/**
 * GET /api/v2/evidence/:id/download
 * Authorized evidence file stream from Cloudflare R2 (Strictly protected; no public access)
 */
evidenceRouter.get('/:id/download', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);
  const evidenceId = c.req.param('id');

  const [evidence] = await db
    .select()
    .from(evidenceFiles)
    .where(eq(evidenceFiles.id, evidenceId))
    .limit(1);

  if (!evidence) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Evidence file '${evidenceId}' not found.` } },
      404
    );
  }

  // Authorization check
  if (!isSuperAdmin(callerAssignments) && evidence.uploadedBy !== caller.id) {
    if (evidence.submissionId) {
      const [submission] = await db
        .select()
        .from(resultSubmissions)
        .where(eq(resultSubmissions.id, evidence.submissionId))
        .limit(1);

      if (
        submission &&
        !hasGeographicAuthority(callerAssignments, {
          stateCode: submission.stateCode,
          lgaCode: submission.lgaCode,
          wardCode: submission.wardCode,
          pollingUnitCode: submission.pollingUnitCode,
        })
      ) {
        return c.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized to download this evidence file.' } },
          403
        );
      }
    }
  }

  if (!c.env.EVIDENCE || typeof c.env.EVIDENCE.get !== 'function') {
    return c.json(
      { success: false, error: { code: 'R2_UNAVAILABLE', message: 'Evidence storage bucket is not available.' } },
      503
    );
  }

  const r2Object = await c.env.EVIDENCE.get(evidence.objectKey);
  if (!r2Object) {
    return c.json(
      { success: false, error: { code: 'OBJECT_NOT_FOUND', message: 'Evidence binary not found in storage.' } },
      404
    );
  }

  const headers = new Headers();
  headers.set('Content-Type', evidence.mimeType);
  headers.set('Content-Length', String(evidence.fileSizeBytes));
  if (evidence.sha256) {
    headers.set('ETag', `"${evidence.sha256}"`);
  }
  headers.set('Cache-Control', 'private, no-cache, no-transform');

  if (typeof (r2Object as any).arrayBuffer === 'function') {
    const arrayBuf = await (r2Object as any).arrayBuffer();
    return new Response(arrayBuf, { status: 200, headers });
  }

  return new Response((r2Object as any).body, { status: 200, headers });
});
