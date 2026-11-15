// backend/src/queues/consumer.ts
// Cloudflare Queue consumer for electoral-collation-alerts-v2

import type { Env } from '../types/env';
import type { QueueMessage } from './types';
import { eq } from 'drizzle-orm';
import { createDb } from '../database/client';
import { adminNotifications, auditEvents, users } from '../database/schema';
import { CollationService } from '../features/collation/service';

export async function handleQueueBatch(
  batch: MessageBatch<QueueMessage>,
  env: Env,
  _ctx: ExecutionContext
): Promise<void> {
  const db = createDb(env.DB);

  for (const message of batch.messages) {
    try {
      const data = message.body;

      switch (data.type) {
        case 'SUPER_ADMIN_CORRECTION_ALERT': {
          await db.insert(adminNotifications).values({
            id: crypto.randomUUID(),
            recipientRole: 'STATE_ADMIN',
            contestId: data.contestId,
            submissionId: data.submissionId,
            notificationType: 'SUPER_ADMIN_CORRECTION',
            title: 'Super Admin Result Correction',
            message: `Result corrected for contest ${data.contestId} at PU ${data.pollingUnitId}. Reason: ${data.reason}`,
            payloadJson: JSON.stringify(data),
            isRead: 0,
          });
          message.ack();
          break;
        }

        case 'TURNOUT_ANOMALY_ALERT': {
          await db.insert(adminNotifications).values({
            id: crypto.randomUUID(),
            recipientRole: 'SUPER_ADMIN',
            contestId: data.contestId,
            notificationType: 'TURNOUT_ANOMALY',
            title: 'Turnout Anomaly Flagged',
            message: `Votes cast (${data.totalVotesCast}) exceeds accredited voters (${data.accreditedVoters}) at PU ${data.pollingUnitId}`,
            payloadJson: JSON.stringify(data),
            isRead: 0,
          });
          message.ack();
          break;
        }

        case 'DISCREPANCY_ALERT': {
          await db.insert(adminNotifications).values({
            id: crypto.randomUUID(),
            recipientRole: 'LGA_ADMIN',
            contestId: data.contestId,
            notificationType: 'DISCREPANCY',
            title: 'Discrepancy Detected',
            message: data.description,
            payloadJson: JSON.stringify(data),
            isRead: 0,
          });
          message.ack();
          break;
        }

        case 'COLLATION_RECALCULATE': {
          const collationService = new CollationService(db);
          await collationService.recalculateContestAggregates(data.contestId, {
            triggerReason: 'QUEUE_TRIGGER',
          });

          let actorId: string | null = null;
          if (data.triggeredBy) {
            const [u] = await db
              .select({ id: users.id })
              .from(users)
              .where(eq(users.id, data.triggeredBy))
              .limit(1);
            if (u) actorId = u.id;
          }

          await db.insert(auditEvents).values({
            id: crypto.randomUUID(),
            action: 'COLLATION_RECALCULATE_TRIGGERED',
            actorId,
            entityType: 'contest',
            entityId: data.contestId,
            afterJson: JSON.stringify(data),
          });
          message.ack();
          break;
        }

        case 'SYSTEM_AUDIT_LOG': {
          let actorId: string | null = null;
          if (data.actorId) {
            const [u] = await db
              .select({ id: users.id })
              .from(users)
              .where(eq(users.id, data.actorId))
              .limit(1);
            if (u) actorId = u.id;
          }

          await db.insert(auditEvents).values({
            id: crypto.randomUUID(),
            action: data.action,
            actorId,
            entityType: 'system',
            entityId: data.targetId ?? 'global',
            afterJson: JSON.stringify(data.metadata ?? {}),
          });
          message.ack();
          break;
        }

        default: {
          console.warn('Unknown queue message type:', (data as any)?.type);
          message.ack();
        }
      }
    } catch (err) {
      console.error(`Failed to process queue message ${message.id}:`, err);
      message.retry();
    }
  }
}
