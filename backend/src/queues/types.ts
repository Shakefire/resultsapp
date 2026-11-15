// backend/src/queues/types.ts
// Queue message contracts for Smart Electoral Results V2

export type CollationAlertMessageType =
  | 'COLLATION_RECALCULATE'
  | 'SUPER_ADMIN_CORRECTION_ALERT'
  | 'TURNOUT_ANOMALY_ALERT'
  | 'DISCREPANCY_ALERT'
  | 'SYSTEM_AUDIT_LOG';

export interface CollationRecalculateMessage {
  type: 'COLLATION_RECALCULATE';
  contestId: string;
  pollingUnitId: string;
  submissionId: string;
  timestamp: string;
  triggeredBy: string;
}

export interface SuperAdminCorrectionAlertMessage {
  type: 'SUPER_ADMIN_CORRECTION_ALERT';
  contestId: string;
  pollingUnitId: string;
  submissionId: string;
  correctionId: string;
  adminUserId: string;
  reason: string;
  timestamp: string;
}

export interface TurnoutAnomalyAlertMessage {
  type: 'TURNOUT_ANOMALY_ALERT';
  contestId: string;
  pollingUnitId: string;
  accreditedVoters: number;
  totalVotesCast: number;
  registeredVoters: number;
  timestamp: string;
}

export interface DiscrepancyAlertMessage {
  type: 'DISCREPANCY_ALERT';
  contestId: string;
  pollingUnitId: string;
  description: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  timestamp: string;
}

export interface SystemAuditLogMessage {
  type: 'SYSTEM_AUDIT_LOG';
  action: string;
  actorId?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export type QueueMessage =
  | CollationRecalculateMessage
  | SuperAdminCorrectionAlertMessage
  | TurnoutAnomalyAlertMessage
  | DiscrepancyAlertMessage
  | SystemAuditLogMessage;
