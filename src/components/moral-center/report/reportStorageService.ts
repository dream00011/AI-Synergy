import type { ReportDocument, SavedReportSummary } from './reportTypes';

const LOCAL_STORAGE_KEY = 'mdc_saved_reports_fallback_v1';
const PENDING_REPORT_KEY = 'mdc_pending_studio_report_v1';
const REPORTS_UPDATED_EVENT = 'mdc_saved_reports_updated';
const OPEN_REPORT_STUDIO_EVENT = 'mdc_open_report_studio';

let inMemoryPendingReport: ReportDocument | null = null;

function readLocalFallback(): SavedReportSummary[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(list: SavedReportSummary[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore quota issues
  }
}

export function notifySavedReportsUpdated() {
  window.dispatchEvent(new CustomEvent(REPORTS_UPDATED_EVENT));
}

export function onSavedReportsUpdated(listener: () => void): () => void {
  window.addEventListener(REPORTS_UPDATED_EVENT, listener);
  return () => window.removeEventListener(REPORTS_UPDATED_EVENT, listener);
}

export async function fetchSavedReportsFromApi(): Promise<SavedReportSummary[]> {
  try {
    const res = await fetch('/api/pilot-sqlite/saved-reports', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json?.ok && Array.isArray(json.reports)) {
        writeLocalFallback(json.reports);
        return json.reports;
      }
    }
  } catch (err) {
    console.warn('fetchSavedReportsFromApi fallback to localStorage:', err);
  }
  return readLocalFallback();
}

export async function saveReportToApi(doc: ReportDocument): Promise<ReportDocument> {
  const now = new Date().toISOString();
  const payloadDoc: ReportDocument = {
    ...doc,
    updatedAt: now,
    createdAt: doc.createdAt || now
  };

  // Optimistic local fallback update
  const currentLocal = readLocalFallback();
  const summary: SavedReportSummary = {
    id: payloadDoc.id,
    title: payloadDoc.title,
    subtitle: payloadDoc.subtitle,
    sourcePageId: payloadDoc.sourceMeta?.pageId || '',
    sourceDomainTitle: payloadDoc.sourceMeta?.domainTitle || '',
    sourceTopicTitle: payloadDoc.sourceMeta?.topicTitle || '',
    userTier: payloadDoc.sourceMeta?.userTier || 'A1',
    aspectRatio: payloadDoc.aspectRatio,
    templateId: payloadDoc.templateId,
    document: payloadDoc,
    createdAt: payloadDoc.createdAt,
    updatedAt: payloadDoc.updatedAt
  };
  const nextLocal = [summary, ...currentLocal.filter((r) => r.id !== payloadDoc.id)];
  writeLocalFallback(nextLocal);

  try {
    const res = await fetch('/api/pilot-sqlite/saved-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: payloadDoc.id,
        title: payloadDoc.title,
        subtitle: payloadDoc.subtitle,
        sourcePageId: payloadDoc.sourceMeta?.pageId || '',
        sourceDomainTitle: payloadDoc.sourceMeta?.domainTitle || '',
        sourceTopicTitle: payloadDoc.sourceMeta?.topicTitle || '',
        userTier: payloadDoc.sourceMeta?.userTier || 'A1',
        aspectRatio: payloadDoc.aspectRatio,
        templateId: payloadDoc.templateId,
        document: payloadDoc
      })
    });
    if (res.ok) {
      const json = await res.json();
      notifySavedReportsUpdated();
      return (json?.document as ReportDocument) || payloadDoc;
    }
  } catch (err) {
    console.warn('saveReportToApi fallback to localStorage:', err);
  }

  notifySavedReportsUpdated();
  return payloadDoc;
}

export async function deleteSavedReportFromApi(id: string): Promise<boolean> {
  const currentLocal = readLocalFallback();
  writeLocalFallback(currentLocal.filter((r) => r.id !== id));

  try {
    const res = await fetch(`/api/pilot-sqlite/saved-reports?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    if (res.ok) {
      notifySavedReportsUpdated();
      return true;
    }
  } catch (err) {
    console.warn('deleteSavedReportFromApi error:', err);
  }
  notifySavedReportsUpdated();
  return true;
}

/**
 * ส่ง ReportDocument ไปเปิดในเมนู "รายงาน" ทันทีพร้อมบันทึกลง PostgreSQL DB-MDC
 */
export async function openReportInStudio(doc: ReportDocument): Promise<void> {
  inMemoryPendingReport = doc;
  try {
    sessionStorage.setItem(PENDING_REPORT_KEY, JSON.stringify(doc));
  } catch {
    // ignore storage limits
  }
  // Fire persistence in background so navigation feels instantaneous
  saveReportToApi(doc).catch(() => {});
  window.dispatchEvent(new CustomEvent(OPEN_REPORT_STUDIO_EVENT, { detail: doc }));
}

export function consumePendingStudioReport(): ReportDocument | null {
  if (inMemoryPendingReport) {
    const out = inMemoryPendingReport;
    inMemoryPendingReport = null;
    try {
      sessionStorage.removeItem(PENDING_REPORT_KEY);
    } catch {}
    return out;
  }
  try {
    const raw = sessionStorage.getItem(PENDING_REPORT_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_REPORT_KEY);
    return JSON.parse(raw) as ReportDocument;
  } catch {
    return null;
  }
}

export function onOpenReportStudio(listener: (doc: ReportDocument) => void): () => void {
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<ReportDocument>).detail;
    if (detail) listener(detail);
  };
  window.addEventListener(OPEN_REPORT_STUDIO_EVENT, handler);
  return () => window.removeEventListener(OPEN_REPORT_STUDIO_EVENT, handler);
}
