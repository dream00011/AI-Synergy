export interface DefaultAgencyMeta {
  agencyCode: string;
  agencyName: string;
  shortMenuLabel: string;
  ministry: string;
  province: string;
  region: string;
  description: string;
}

export interface CanonicalSynergyTopic {
  id: string;
  dimensionId: string;
  dimensionTitle: string;
  title: string;
  description: string;
  internalTableIds: string[];
  externalTableIds: string[];
  compatibilityScore: number;
  summaryHeadline: string;
  lastSynergizedAt: string;
  domainId?: string;
  domainTitle?: string;
  pageId?: string;
  accentColor?: string;
  sourceOrigin?: string;
}

export interface CanonicalSynergyDomain {
  domainId: string;
  domainTitle: string;
  pageId: string;
  color: string;
  description: string;
  topics: CanonicalSynergyTopic[];
}

export const DEFAULT_AGENCIES: DefaultAgencyMeta[];
export const CHIANG_RAI_PROVINCIAL_BENCHMARKS: Record<string, any>;
export const CANONICAL_SYNERGY_DOMAINS: CanonicalSynergyDomain[];
export function flattenCanonicalTopics(): Array<CanonicalSynergyTopic & { domainId: string; domainTitle: string; pageId: string; accentColor: string; sourceOrigin: string }>;
export function buildProvinceHighlightForTopic(topic: any, provinceFilter: string): Record<string, any>;
export function buildEnrichedTopicApiPayload(params: {
  topic: any;
  provinceFilter: string;
  dashboardRecord: any;
  provinceDatasetRows?: any[];
  includeRaw?: boolean;
  agency: { agencyCode: string; agencyName: string; province: string };
}): Record<string, any>;
