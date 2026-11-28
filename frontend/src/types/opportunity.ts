import type { PagedResult } from './lead';
import type { RelatedActivityItem, RelatedQuoteItem } from './accountContact';

export type OpportunityStage = 'Qualify' | 'Develop' | 'Propose' | 'Close';
export type OpportunityStatus = 'Open' | 'Won' | 'Lost';

export const OPPORTUNITY_STAGES: OpportunityStage[] = ['Qualify', 'Develop', 'Propose', 'Close'];
export const OPPORTUNITY_STATUSES: OpportunityStatus[] = ['Open', 'Won', 'Lost'];

export interface OpportunitySummary {
  opportunityId: string;
  name: string;
  accountId: string;
  accountName: string;
  primaryContactId?: string | null;
  primaryContactName?: string | null;
  estimatedRevenue: number;
  actualRevenue?: number | null;
  probability: number;
  weightedRevenue: number;
  expectedCloseDate?: string | null;
  actualCloseDate?: string | null;
  salesStage: OpportunityStage;
  status: OpportunityStatus;
  closeReason?: string | null;
  description?: string | null;
  createdAt: string;
  modifiedAt: string;
}

export interface StagePipelineMetric {
  stage: OpportunityStage;
  count: number;
  totalEstimatedRevenue: number;
  totalWeightedRevenue: number;
}

export interface OpportunityStats {
  totalOpportunities: number;
  openOpportunities: number;
  wonOpportunities: number;
  lostOpportunities: number;
  totalOpenRevenue: number;
  totalWeightedOpenRevenue: number;
  totalWonRevenue: number;
  stages: StagePipelineMetric[];
}

export interface OpportunityStageHistory {
  opportunityStageHistoryId: string;
  fromStage?: OpportunityStage | null;
  toStage: OpportunityStage;
  fromStatus?: OpportunityStatus | null;
  toStatus: OpportunityStatus;
  probability: number;
  estimatedRevenue: number;
  reason?: string | null;
  changedAt: string;
}

export interface OpportunityDetail extends OpportunitySummary {
  primaryContactEmail?: string | null;
  primaryContactPhone?: string | null;
  stageHistory: OpportunityStageHistory[];
  quotes: RelatedQuoteItem[];
  activities: RelatedActivityItem[];
}

export interface SaveOpportunityRequest {
  name: string;
  accountId: string;
  primaryContactId?: string | null;
  estimatedRevenue: number;
  probability: number;
  expectedCloseDate?: string | null;
  salesStage: OpportunityStage;
  description?: string | null;
}

export interface ChangeOpportunityStageRequest {
  targetStage: OpportunityStage;
  probability?: number;
  reason?: string | null;
}

export interface WinOpportunityRequest {
  actualRevenue?: number;
  actualCloseDate?: string | null;
  notes?: string | null;
}

export interface LoseOpportunityRequest {
  reason: string;
  actualCloseDate?: string | null;
}

export interface ReopenOpportunityRequest {
  salesStage?: OpportunityStage;
  probability?: number;
  reason?: string | null;
}

export type PagedOpportunities = PagedResult<OpportunitySummary>;
