import { useState, useEffect, useMemo } from 'react';
import {
  fetchGeneratedSynergyDashboardsFromApi,
  onGeneratedSynergyDashboardsUpdated,
  type GeneratedSynergyDashboardRecord
} from '../data/aiSynergyDashboardGeneratorService';
import type { SynergyTopicItem } from './MdcTopSynergyMenuBar';

export const PUBLISHED_SYNERGY_PREFIX = 'gen_syn:';

export function usePublishedDomainSynergies(domainId: string) {
  const [records, setRecords] = useState<GeneratedSynergyDashboardRecord[]>([]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const list = await fetchGeneratedSynergyDashboardsFromApi({
        domainId,
        publishedOnly: true
      });
      if (mounted) setRecords(list.filter((r) => Boolean(r.dashboardSpec)));
    };
    load();
    const unsub = onGeneratedSynergyDashboardsUpdated(load);
    return () => {
      mounted = false;
      unsub();
    };
  }, [domainId]);

  const byTopicKey = useMemo(() => {
    const map = new Map<string, GeneratedSynergyDashboardRecord>();
    for (const r of records) {
      map.set(`${PUBLISHED_SYNERGY_PREFIX}${r.initiativeId}`, r);
    }
    return map;
  }, [records]);

  const toMenuItems = (filterDimensionIds?: string[]): SynergyTopicItem[] => {
    const filtered = filterDimensionIds
      ? records.filter((r) => filterDimensionIds.includes(r.dimensionId))
      : records;
    return filtered.map((r) => ({
      id: `${PUBLISHED_SYNERGY_PREFIX}${r.initiativeId}`,
      name: r.topicTitle,
      shortLabel: r.topicTitle.replace(/^Synergy\s+/i, '').trim(),
      externalAgency: r.dashboardSpec?.externalAgencyLabel || 'หน่วยงานภาคี',
      dimensionKey: r.dimensionId,
      dimensionName: r.dimensionTitle || r.domainTitle,
      dimensionColor: r.accentColor || '#059669'
    }));
  };

  return {
    records,
    byTopicKey,
    toMenuItems
  };
}
