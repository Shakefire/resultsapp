// backend/tests/queues.test.ts
import { describe, it, expect, vi } from 'vitest';
import { handleQueueBatch } from '../src/queues/consumer';
import type { Env } from '../src/types/env';
import type { QueueMessage } from '../src/queues/types';
import { createTestEnv } from './helpers/test-d1';

function createMockQueueEnv() {
  const insertMock = vi.fn().mockReturnValue({
    values: vi.fn().mockResolvedValue({ success: true }),
  });

  const env: Env = {
    DB: {
      insert: insertMock,
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      }),
      batch: vi.fn().mockResolvedValue([]),
    } as unknown as D1Database,

    EVIDENCE: {} as unknown as R2Bucket,
    SESSIONS: {} as unknown as KVNamespace,
    COLLATION_ALERTS_QUEUE: {} as unknown as Queue<any>,
    COLLATION_DLQ: {} as unknown as Queue<any>,
    ENVIRONMENT: 'test',
    APP_NAME: 'Test',
  };

  return { env, insertMock };
}

describe('Cloudflare Queue Consumer (electoral-collation-alerts-v2)', () => {
  it('processes SUPER_ADMIN_CORRECTION_ALERT and acknowledges message', async () => {
    const { env } = createTestEnv();

    const ackMock = vi.fn();
    const retryMock = vi.fn();

    const message: Message<QueueMessage> = {
      id: 'msg-01',
      timestamp: new Date(),
      body: {
        type: 'SUPER_ADMIN_CORRECTION_ALERT',
        contestId: 'CONT-PRES-2027',
        pollingUnitId: 'FC-06-01-001',
        submissionId: 'sub1',
        correctionId: 'corr1',
        adminUserId: 'admin1',
        reason: 'Recount ordered by tribunal',
        timestamp: new Date().toISOString(),
      },
      ack: ackMock,
      retry: retryMock,
    };

    const batch: MessageBatch<QueueMessage> = {
      queue: 'electoral-collation-alerts-v2',
      messages: [message],
      ackAll: vi.fn(),
      retryAll: vi.fn(),
    };

    const ctx = {} as ExecutionContext;
    await handleQueueBatch(batch, env, ctx);

    expect(ackMock).toHaveBeenCalled();
    expect(retryMock).not.toHaveBeenCalled();
  });

  it('processes TURNOUT_ANOMALY_ALERT and acknowledges message', async () => {
    const { env } = createMockQueueEnv();

    const ackMock = vi.fn();
    const retryMock = vi.fn();

    const message: Message<QueueMessage> = {
      id: 'msg-02',
      timestamp: new Date(),
      body: {
        type: 'TURNOUT_ANOMALY_ALERT',
        contestId: 'c1',
        pollingUnitId: 'pu1',
        accreditedVoters: 500,
        totalVotesCast: 550,
        registeredVoters: 600,
        timestamp: new Date().toISOString(),
      },
      ack: ackMock,
      retry: retryMock,
    };

    const batch: MessageBatch<QueueMessage> = {
      queue: 'electoral-collation-alerts-v2',
      messages: [message],
      ackAll: vi.fn(),
      retryAll: vi.fn(),
    };

    const ctx = {} as ExecutionContext;
    await handleQueueBatch(batch, env, ctx);

    expect(ackMock).toHaveBeenCalled();
    expect(retryMock).not.toHaveBeenCalled();
  });

  it('calls message.retry() when database operation fails', async () => {
    const env: Env = {
      DB: {
        insert: vi.fn().mockImplementation(() => {
          throw new Error('Database connection failed');
        }),
        prepare: vi.fn().mockImplementation(() => {
          throw new Error('Database connection failed');
        }),
      } as unknown as D1Database,
      EVIDENCE: {} as unknown as R2Bucket,
      SESSIONS: {} as unknown as KVNamespace,
      COLLATION_ALERTS_QUEUE: {} as unknown as Queue<any>,
      COLLATION_DLQ: {} as unknown as Queue<any>,
      ENVIRONMENT: 'test',
      APP_NAME: 'Test',
    };

    const ackMock = vi.fn();
    const retryMock = vi.fn();

    const message: Message<QueueMessage> = {
      id: 'msg-err',
      timestamp: new Date(),
      body: {
        type: 'TURNOUT_ANOMALY_ALERT',
        contestId: 'c1',
        pollingUnitId: 'pu1',
        accreditedVoters: 500,
        totalVotesCast: 550,
        registeredVoters: 600,
        timestamp: new Date().toISOString(),
      },
      ack: ackMock,
      retry: retryMock,
    };

    const batch: MessageBatch<QueueMessage> = {
      queue: 'electoral-collation-alerts-v2',
      messages: [message],
      ackAll: vi.fn(),
      retryAll: vi.fn(),
    };

    const ctx = {} as ExecutionContext;
    await handleQueueBatch(batch, env, ctx);

    expect(retryMock).toHaveBeenCalled();
    expect(ackMock).not.toHaveBeenCalled();
  });
});
