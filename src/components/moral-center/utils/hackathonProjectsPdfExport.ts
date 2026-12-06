import { jsPDF } from 'jspdf';
import { domToCanvas } from 'modern-screenshot';
import {
  type HackathonProject,
  formatBangkokSubmissionTime,
  getProposerLevelLabel
} from '../data/pilotHackathonService';
import {
  applyThaiPdfTypographyStyle,
  ensureThaiFontsLoaded,
  getEmbeddedThaiFontCssText,
  normalizeThaiForPdf
} from './thaiPdfFontHelper';

export interface ExportAllProjectsPdfOptions {
  province: string;
  projects: HackathonProject[];
  groupNameMap?: Record<string, string>;
  onProgress?: (currentPage: number, totalPages: number) => void;
}

function getTierMeta(scoreVal: number): { label: string; bg: string; color: string; border: string } {
  if (scoreVal >= 85) {
    return { label: 'ดีเลิศ', bg: '#ecfdf5', color: '#047857', border: '#6ee7b7' };
  }
  if (scoreVal >= 70) {
    return { label: 'ดี', bg: '#eff6ff', color: '#1d4ed8', border: '#93c5fd' };
  }
  if (scoreVal >= 50) {
    return { label: 'พอใช้', bg: '#fffbeb', color: '#b45309', border: '#fcd34d' };
  }
  return { label: 'ไม่ผ่าน', bg: '#fef2f2', color: '#b91c1c', border: '#fca5a5' };
}

function sanitizeFilenameSegment(raw: string): string {
  return (raw || 'All')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 50);
}

function buildScoreboardTableEl(
  rows: {
    rank: number;
    project: HackathonProject;
    groupName: string;
    tier: ReturnType<typeof getTierMeta>;
    bangkokTime: string;
  }[]
): HTMLTableElement {
  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  table.style.tableLayout = 'fixed';
  table.style.fontSize = '11px';
  table.style.lineHeight = '1.55';
  table.style.marginTop = '4px';

  const colWidths = ['7%', '34%', '25%', '11%', '9%', '14%'];
  const colgroup = document.createElement('colgroup');
  colWidths.forEach((w) => {
    const col = document.createElement('col');
    col.style.width = w;
    colgroup.appendChild(col);
  });
  table.appendChild(colgroup);

  const thead = document.createElement('thead');
  const headTr = document.createElement('tr');
  const headers: { label: string; align: string }[] = [
    { label: 'อันดับ', align: 'center' },
    { label: 'ชื่อโครงการ', align: 'left' },
    { label: 'ผู้เสนอ / หน่วยงาน', align: 'left' },
    { label: 'คะแนน AI', align: 'center' },
    { label: 'ระดับ', align: 'center' },
    { label: 'เวลาที่ส่ง', align: 'center' }
  ];
  headers.forEach((h) => {
    const th = document.createElement('th');
    th.textContent = h.label;
    th.style.border = '1px solid #94a3b8';
    th.style.background = '#dbeafe';
    th.style.color = '#1e3a8a';
    th.style.fontWeight = '700';
    th.style.padding = '6px 5px';
    th.style.textAlign = h.align;
    th.style.verticalAlign = 'middle';
    headTr.appendChild(th);
  });
  thead.appendChild(headTr);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  rows.forEach((item, idx) => {
    const tr = document.createElement('tr');
    const bg = item.rank === 1 ? '#fefce8' : idx % 2 === 1 ? '#f8fafc' : '#ffffff';

    const makeTd = (align: string) => {
      const td = document.createElement('td');
      td.style.border = '1px solid #cbd5e1';
      td.style.background = bg;
      td.style.color = '#0f172a';
      td.style.padding = '5px 5px';
      td.style.textAlign = align;
      td.style.verticalAlign = 'top';
      td.style.wordBreak = 'normal';
      td.style.overflowWrap = 'break-word';
      return td;
    };

    const tdRank = makeTd('center');
    tdRank.style.fontWeight = '700';
    tdRank.style.color = item.rank <= 3 ? '#1d4ed8' : '#334155';
    tdRank.textContent = `#${item.rank}`;
    tr.appendChild(tdRank);

    const tdName = makeTd('left');
    const nameDiv = document.createElement('div');
    nameDiv.style.fontWeight = '700';
    nameDiv.style.color = '#0f172a';
    nameDiv.textContent = normalizeThaiForPdf(item.project.projectName) || '-';
    tdName.appendChild(nameDiv);
    const grpDiv = document.createElement('div');
    grpDiv.style.fontSize = '9.5px';
    grpDiv.style.color = '#64748b';
    grpDiv.style.marginTop = '2px';
    grpDiv.textContent = normalizeThaiForPdf(`${item.groupName} • คุณธรรม: ${item.project.targetMoralVirtue || '-'}`);
    tdName.appendChild(grpDiv);
    tr.appendChild(tdName);

    const tdProposer = makeTd('left');
    const proposerMain = document.createElement('div');
    proposerMain.style.fontWeight = '600';
    proposerMain.textContent = normalizeThaiForPdf(item.project.proposerName) || 'ผู้ร่วมกิจกรรม Hackathon';
    tdProposer.appendChild(proposerMain);
    if (item.project.proposerAgency) {
      const agencySub = document.createElement('div');
      agencySub.style.fontSize = '9.5px';
      agencySub.style.color = '#64748b';
      agencySub.style.marginTop = '1px';
      agencySub.textContent = normalizeThaiForPdf(item.project.proposerAgency);
      tdProposer.appendChild(agencySub);
    }
    tr.appendChild(tdProposer);

    const tdScore = makeTd('center');
    tdScore.style.fontWeight = '800';
    tdScore.style.color = '#1d4ed8';
    tdScore.textContent = Number(item.project.aiScore || 0).toFixed(2);
    tr.appendChild(tdScore);

    const tdTier = makeTd('center');
    const tierSpan = document.createElement('span');
    tierSpan.textContent = normalizeThaiForPdf(item.tier.label);
    tierSpan.style.display = 'inline-block';
    tierSpan.style.padding = '2px 7px';
    tierSpan.style.lineHeight = '1.45';
    tierSpan.style.borderRadius = '999px';
    tierSpan.style.fontSize = '9.5px';
    tierSpan.style.fontWeight = '700';
    tierSpan.style.background = item.tier.bg;
    tierSpan.style.color = item.tier.color;
    tierSpan.style.border = `1px solid ${item.tier.border}`;
    tdTier.appendChild(tierSpan);
    tr.appendChild(tdTier);

    const tdTime = makeTd('center');
    tdTime.style.fontSize = '9.5px';
    tdTime.style.color = '#475569';
    tdTime.textContent = normalizeThaiForPdf(item.bangkokTime);
    tr.appendChild(tdTime);

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  return table;
}

/**
 * ส่งออกรายงานสรุปผลคะแนนและรายละเอียดฉบับเต็มของทุกโครงการ Hackathon ในจังหวัดเป็นไฟล์ PDF ขนาด A4 แนวตั้ง (สำหรับ Admin)
 */
export async function exportAllHackathonProjectsToPdf(
  options: ExportAllProjectsPdfOptions
): Promise<void> {
  const { province, projects, groupNameMap = {}, onProgress } = options;
  if (!projects || projects.length === 0) return;

  const cleanProvince = normalizeThaiForPdf((province || 'พื้นที่นำร่อง').replace(/^จ\./, '').trim());
  const sortedProjects = [...projects].sort(
    (a, b) => (Number(b.aiScore) || 0) - (Number(a.aiScore) || 0)
  );

  const A4_WIDTH_PX = 794;
  const A4_HEIGHT_PX = 1123;
  const PAD_X = 44;
  const PAD_TOP = 40;
  const PAD_BOTTOM = 44;
  const CONTENT_WIDTH_PX = A4_WIDTH_PX - PAD_X * 2;
  const MAX_CONTENT_HEIGHT_PX = A4_HEIGHT_PX - PAD_TOP - PAD_BOTTOM - 28;

  const stagingRoot = document.createElement('div');
  stagingRoot.style.position = 'fixed';
  stagingRoot.style.left = '-10000px';
  stagingRoot.style.top = '0';
  stagingRoot.style.width = `${A4_WIDTH_PX}px`;
  stagingRoot.style.background = '#ffffff';
  stagingRoot.style.color = '#0f172a';
  stagingRoot.style.zIndex = '-1';
  stagingRoot.style.pointerEvents = 'none';
  applyThaiPdfTypographyStyle(stagingRoot);
  document.body.appendChild(stagingRoot);

  try {
    await ensureThaiFontsLoaded();
    const embeddedFontCss = await getEmbeddedThaiFontCssText();

    const createPageWrapper = (): { page: HTMLDivElement; body: HTMLDivElement } => {
      const page = document.createElement('div');
      page.style.width = `${A4_WIDTH_PX}px`;
      page.style.height = `${A4_HEIGHT_PX}px`;
      page.style.boxSizing = 'border-box';
      page.style.padding = `${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px ${PAD_X}px`;
      page.style.background = '#ffffff';
      page.style.color = '#0f172a';
      page.style.display = 'flex';
      page.style.flexDirection = 'column';
      page.style.justifyContent = 'space-between';
      applyThaiPdfTypographyStyle(page);

      const body = document.createElement('div');
      body.style.width = `${CONTENT_WIDTH_PX}px`;
      body.style.boxSizing = 'border-box';
      page.appendChild(body);
      stagingRoot.appendChild(page);
      return { page, body };
    };

    const pages: { page: HTMLDivElement; body: HTMLDivElement }[] = [createPageWrapper()];
    let current = pages[0];

    const startNewPage = () => {
      current = createPageWrapper();
      pages.push(current);
    };

    const appendBlockWithPagination = (el: HTMLElement) => {
      current.body.appendChild(el);
      if (current.body.scrollHeight > MAX_CONTENT_HEIGHT_PX && current.body.children.length > 1) {
        current.body.removeChild(el);
        startNewPage();
        current.body.appendChild(el);
      }
    };

    // =========================================================================
    // PART 1: หน้าแรก — หัวรายงานสรุป + KPI + ตารางสรุปอันดับทุกโครงการ
    // =========================================================================
    const exportDateStr = new Date().toLocaleString('th-TH', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const scores = sortedProjects.map((p) => Number(p.aiScore || 0));
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;
    const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const excellentCount = scores.filter((s) => s >= 85).length;

    const coverHeader = document.createElement('div');
    coverHeader.style.display = 'flex';
    coverHeader.style.flexDirection = 'column';
    coverHeader.style.gap = '8px';
    coverHeader.style.borderBottom = '2px solid #1e3a8a';
    coverHeader.style.paddingBottom = '12px';
    coverHeader.style.marginBottom = '14px';

    const coverTitle = document.createElement('div');
    coverTitle.textContent = `รายงานผลคะแนนและรายละเอียดข้อเสนอโครงการ Hackathon ทั้งหมด`;
    coverTitle.style.fontSize = '18px';
    coverTitle.style.fontWeight = '800';
    coverTitle.style.lineHeight = '1.45';
    coverTitle.style.color = '#1e3a8a';
    coverHeader.appendChild(coverTitle);

    const coverSub = document.createElement('div');
    coverSub.textContent = `จังหวัด${cleanProvince} • จำนวนโครงการที่ส่งทั้งหมด ${sortedProjects.length} โครงการ • ส่งออกข้อมูล ณ วันที่ ${exportDateStr} น. (Bangkok)`;
    coverSub.style.fontSize = '12.5px';
    coverSub.style.fontWeight = '600';
    coverSub.style.lineHeight = '1.45';
    coverSub.style.color = '#475569';
    coverHeader.appendChild(coverSub);

    appendBlockWithPagination(coverHeader);

    // 4 KPI Cards
    const kpiGrid = document.createElement('div');
    kpiGrid.style.display = 'grid';
    kpiGrid.style.gridTemplateColumns = 'repeat(4, 1fr)';
    kpiGrid.style.gap = '10px';
    kpiGrid.style.marginBottom = '14px';

    const kpiItems = [
      { label: 'จำนวนโครงการทั้งหมด', value: `${sortedProjects.length} โครงการ`, bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
      { label: 'คะแนนประเมินสูงสุด', value: `${maxScore.toFixed(2)} / 100`, bg: '#fefce8', border: '#fde047', color: '#a16207' },
      { label: 'คะแนนเฉลี่ยรวม', value: `${avgScore.toFixed(2)} / 100`, bg: '#f5f3ff', border: '#c4b5fd', color: '#6d28d9' },
      { label: 'ระดับดีเลิศ (≥ 85)', value: `${excellentCount} โครงการ`, bg: '#ecfdf5', border: '#a7f3d0', color: '#047857' }
    ];
    kpiItems.forEach((kpi) => {
      const card = document.createElement('div');
      card.style.background = kpi.bg;
      card.style.border = `1px solid ${kpi.border}`;
      card.style.borderRadius = '8px';
      card.style.padding = '8px 10px';
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.gap = '2px';

      const lbl = document.createElement('div');
      lbl.textContent = kpi.label;
      lbl.style.fontSize = '10.5px';
      lbl.style.fontWeight = '600';
      lbl.style.color = '#475569';
      card.appendChild(lbl);

      const val = document.createElement('div');
      val.textContent = kpi.value;
      val.style.fontSize = '15px';
      val.style.fontWeight = '800';
      val.style.color = kpi.color;
      card.appendChild(val);

      kpiGrid.appendChild(card);
    });
    appendBlockWithPagination(kpiGrid);

    const tableHeading = document.createElement('div');
    tableHeading.textContent = 'ตารางสรุปอันดับและผลคะแนนทุกโครงการ (เรียงตามคะแนนสูงสุดไปต่ำสุด)';
    tableHeading.style.fontSize = '13.5px';
    tableHeading.style.fontWeight = '700';
    tableHeading.style.color = '#0f172a';
    tableHeading.style.marginBottom = '6px';
    appendBlockWithPagination(tableHeading);

    const preparedScoreRows = sortedProjects.map((p, idx) => {
      const scoreVal = Number(p.aiScore || 0);
      const timeMeta = formatBangkokSubmissionTime(p.createdAt);
      return {
        rank: idx + 1,
        project: p,
        groupName: p.groupName || groupNameMap[p.groupKey] || p.groupKey || '-',
        tier: getTierMeta(scoreVal),
        bangkokTime: `${timeMeta.dateOnly} ${timeMeta.timeOnly}`
      };
    });

    // Paginate scoreboard table cleanly with repeated thead
    let remainingTableRows = [...preparedScoreRows];
    while (remainingTableRows.length > 0) {
      const tableEl = buildScoreboardTableEl(remainingTableRows);
      current.body.appendChild(tableEl);
      if (current.body.scrollHeight <= MAX_CONTENT_HEIGHT_PX) {
        break;
      }

      const tbody = tableEl.querySelector('tbody');
      const totalInChunk = remainingTableRows.length;
      let removed = 0;
      while (totalInChunk - removed > 0 && current.body.scrollHeight > MAX_CONTENT_HEIGHT_PX) {
        const lastTr = tbody?.lastElementChild;
        if (!lastTr) break;
        tbody?.removeChild(lastTr);
        removed += 1;
      }

      const kept = totalInChunk - removed;
      if (kept <= 0) {
        current.body.removeChild(tableEl);
        if (current.body.children.length > 0) {
          startNewPage();
          continue;
        }
        const fallbackEl = buildScoreboardTableEl(remainingTableRows.slice(0, 1));
        current.body.appendChild(fallbackEl);
        remainingTableRows = remainingTableRows.slice(1);
        if (remainingTableRows.length > 0) startNewPage();
        continue;
      }

      remainingTableRows = remainingTableRows.slice(kept);
      if (remainingTableRows.length > 0) {
        startNewPage();
      }
    }

    // =========================================================================
    // PART 2: รายละเอียดฉบับเต็มของแต่ละโครงการ (อันดับ #1 ถึง #N — เริ่มหน้าใหม่ทุกโครงการ)
    // =========================================================================
    const appendDetailSection = (
      title: string,
      content: string,
      opts: { bg: string; border: string; titleColor: string; textColor: string }
    ) => {
      const cleanText = normalizeThaiForPdf(content || '-').trim();
      const lines = cleanText.split(/\r?\n/).filter((l, i, arr) => l.trim().length > 0 || (i > 0 && arr[i - 1].trim().length > 0));

      const makeBox = (headingText: string, bodyLines: string[]) => {
        const box = document.createElement('div');
        box.style.background = opts.bg;
        box.style.border = `1px solid ${opts.border}`;
        box.style.borderRadius = '8px';
        box.style.padding = '10px 14px';
        box.style.marginBottom = '10px';
        box.style.width = '100%';
        box.style.boxSizing = 'border-box';

        const h = document.createElement('div');
        h.textContent = normalizeThaiForPdf(headingText);
        h.style.fontSize = '13px';
        h.style.fontWeight = '700';
        h.style.color = opts.titleColor;
        h.style.marginBottom = '5px';
        h.style.lineHeight = '1.5';
        box.appendChild(h);

        bodyLines.forEach((line) => {
          const p = document.createElement('div');
          p.textContent = line.trim() === '' ? '\u00A0' : normalizeThaiForPdf(line);
          p.style.fontSize = '12px';
          p.style.color = opts.textColor;
          p.style.lineHeight = '1.62';
          p.style.whiteSpace = 'pre-wrap';
          p.style.wordBreak = 'normal';
          p.style.overflowWrap = 'break-word';
          p.style.marginBottom = '2px';
          box.appendChild(p);
        });
        return box;
      };

      // Try placing whole section box first
      const fullBox = makeBox(title, lines.length > 0 ? lines : ['-']);
      current.body.appendChild(fullBox);
      if (current.body.scrollHeight <= MAX_CONTENT_HEIGHT_PX) {
        return;
      }

      // If it fits on a fresh page as a single intact box, move it cleanly
      current.body.removeChild(fullBox);
      if (current.body.children.length > 0) {
        startNewPage();
        current.body.appendChild(fullBox);
        if (current.body.scrollHeight <= MAX_CONTENT_HEIGHT_PX) {
          return;
        }
        current.body.removeChild(fullBox);
      }

      // Very long section (> 1 full page): split line-by-line across pages
      let remaining = lines.length > 0 ? [...lines] : ['-'];
      let partIndex = 0;
      while (remaining.length > 0) {
        const headingLabel = partIndex === 0 ? title : `${title} (ต่อ)`;
        const chunkBox = makeBox(headingLabel, remaining);
        current.body.appendChild(chunkBox);
        if (current.body.scrollHeight <= MAX_CONTENT_HEIGHT_PX) {
          break;
        }

        // Remove paragraphs from bottom until it fits
        let removedLines = 0;
        while (remaining.length - removedLines > 1 && current.body.scrollHeight > MAX_CONTENT_HEIGHT_PX) {
          if (chunkBox.children.length > 2) {
            chunkBox.removeChild(chunkBox.lastElementChild as Node);
            removedLines += 1;
          } else {
            break;
          }
        }

        const kept = remaining.length - removedLines;
        if (kept <= 0) {
          break;
        }
        remaining = remaining.slice(kept);
        if (remaining.length > 0) {
          startNewPage();
          partIndex += 1;
        }
      }
    };

    for (let i = 0; i < sortedProjects.length; i += 1) {
      const p = sortedProjects[i];
      const rank = i + 1;
      const scoreVal = Number(p.aiScore || 0);
      const tier = getTierMeta(scoreVal);
      const groupLabel = p.groupName || groupNameMap[p.groupKey] || p.groupKey || '-';
      const submittedTime = formatBangkokSubmissionTime(p.createdAt).fullBangkok;

      startNewPage();

      // Hero header for this project
      const heroCard = document.createElement('div');
      heroCard.style.display = 'flex';
      heroCard.style.justifyContent = 'space-between';
      heroCard.style.alignItems = 'flex-start';
      heroCard.style.gap = '14px';
      heroCard.style.padding = '14px 16px';
      heroCard.style.borderRadius = '10px';
      heroCard.style.background = '#f8fafc';
      heroCard.style.border = '1.5px solid #cbd5e1';
      heroCard.style.marginBottom = '12px';
      heroCard.style.width = '100%';
      heroCard.style.boxSizing = 'border-box';

      const heroLeft = document.createElement('div');
      heroLeft.style.flex = '1';
      heroLeft.style.minWidth = '0';
      heroLeft.style.display = 'flex';
      heroLeft.style.flexDirection = 'column';
      heroLeft.style.gap = '6px';

      const badgesRow = document.createElement('div');
      badgesRow.style.display = 'flex';
      badgesRow.style.flexWrap = 'wrap';
      badgesRow.style.gap = '6px';

      const makePill = (text: string, bg: string, color: string, border: string) => {
        const span = document.createElement('span');
        span.textContent = normalizeThaiForPdf(text);
        span.style.display = 'inline-block';
        span.style.padding = '3px 8px';
        span.style.lineHeight = '1.45';
        span.style.borderRadius = '6px';
        span.style.fontSize = '10.5px';
        span.style.fontWeight = '700';
        span.style.background = bg;
        span.style.color = color;
        span.style.border = `1px solid ${border}`;
        return span;
      };

      badgesRow.appendChild(makePill(`อันดับที่ #${rank} / ${sortedProjects.length}`, '#1e3a8a', '#ffffff', '#1e3a8a'));
      badgesRow.appendChild(makePill(`คุณธรรม: ${p.targetMoralVirtue || '-'}`, '#eff6ff', '#1d4ed8', '#bfdbfe'));
      badgesRow.appendChild(makePill(groupLabel, '#fef3c7', '#92400e', '#fde68a'));
      const criteriaList = Array.isArray(p.evaluatedCriteriaVirtues) ? p.evaluatedCriteriaVirtues : [];
      if (criteriaList.length > 0) {
        badgesRow.appendChild(
          makePill(`เกณฑ์ประเมิน: ${criteriaList.join(', ')}`, '#ecfdf5', '#065f46', '#a7f3d0')
        );
      }
      heroLeft.appendChild(badgesRow);

      const cleanProjTitle = normalizeThaiForPdf(p.projectName || 'ไม่ระบุชื่อโครงการ').trim();
      const projTitleEl = document.createElement('div');
      projTitleEl.textContent = cleanProjTitle;
      projTitleEl.style.fontSize = cleanProjTitle.length > 85 ? '14px' : cleanProjTitle.length > 48 ? '15.5px' : '17px';
      projTitleEl.style.fontWeight = '800';
      projTitleEl.style.lineHeight = '1.52';
      projTitleEl.style.color = '#0f172a';
      projTitleEl.style.wordBreak = 'normal';
      projTitleEl.style.overflowWrap = 'break-word';
      heroLeft.appendChild(projTitleEl);

      const metaLines = document.createElement('div');
      metaLines.style.display = 'flex';
      metaLines.style.flexDirection = 'column';
      metaLines.style.gap = '2px';
      metaLines.style.fontSize = '11.5px';
      metaLines.style.lineHeight = '1.55';
      metaLines.style.color = '#475569';

      const line1 = document.createElement('div');
      line1.textContent = normalizeThaiForPdf(`ผู้เสนอ: ${p.proposerName || 'ผู้ร่วมกิจกรรม Hackathon'} • ตำแหน่ง/ระดับ: ${p.proposerPosition || getProposerLevelLabel(p.proposerLevel)}`);
      metaLines.appendChild(line1);

      const line2 = document.createElement('div');
      line2.textContent = normalizeThaiForPdf(`หน่วยงาน / สังกัด: ${p.proposerAgency || '-'} • เวลาที่ส่ง: ${submittedTime}`);
      metaLines.appendChild(line2);
      heroLeft.appendChild(metaLines);

      // Right Score Badge
      const heroRight = document.createElement('div');
      heroRight.style.flexShrink = '0';
      heroRight.style.minWidth = '112px';
      heroRight.style.padding = '10px 14px';
      heroRight.style.borderRadius = '10px';
      heroRight.style.background = '#ffffff';
      heroRight.style.border = '1.5px solid #3b82f6';
      heroRight.style.display = 'flex';
      heroRight.style.flexDirection = 'column';
      heroRight.style.alignItems = 'center';
      heroRight.style.gap = '3px';

      const scLabel = document.createElement('div');
      scLabel.textContent = 'คะแนนประเมิน AI';
      scLabel.style.fontSize = '10px';
      scLabel.style.fontWeight = '700';
      scLabel.style.color = '#64748b';
      heroRight.appendChild(scLabel);

      const scVal = document.createElement('div');
      scVal.textContent = `${scoreVal.toFixed(2)}`;
      scVal.style.fontSize = '22px';
      scVal.style.fontWeight = '800';
      scVal.style.lineHeight = '1.25';
      scVal.style.color = '#1d4ed8';
      heroRight.appendChild(scVal);

      const scMax = document.createElement('div');
      scMax.textContent = '/ 100 คะแนน';
      scMax.style.fontSize = '10px';
      scMax.style.color = '#94a3b8';
      heroRight.appendChild(scMax);

      heroRight.appendChild(makePill(`ระดับ${tier.label}`, tier.bg, tier.color, tier.border));

      heroCard.appendChild(heroLeft);
      heroCard.appendChild(heroRight);
      appendBlockWithPagination(heroCard);

      // Challenge Topic
      if (p.challengeTopic) {
        appendDetailSection('โจทย์การแข่งขัน Hackathon', p.challengeTopic, {
          bg: '#f8fafc',
          border: '#e2e8f0',
          titleColor: '#047857',
          textColor: '#1e293b'
        });
      }

      // Target Area & Audience (2-column grid)
      const metaGrid = document.createElement('div');
      metaGrid.style.display = 'grid';
      metaGrid.style.gridTemplateColumns = '1fr 1fr';
      metaGrid.style.gap = '10px';
      metaGrid.style.marginBottom = '10px';
      metaGrid.style.width = '100%';

      const makeMiniCard = (lbl: string, val: string) => {
        const box = document.createElement('div');
        box.style.background = '#f8fafc';
        box.style.border = '1px solid #e2e8f0';
        box.style.borderRadius = '8px';
        box.style.padding = '8px 12px';

        const l = document.createElement('div');
        l.textContent = lbl;
        l.style.fontSize = '11px';
        l.style.fontWeight = '700';
        l.style.color = '#64748b';
        l.style.marginBottom = '3px';
        box.appendChild(l);

        const v = document.createElement('div');
        v.textContent = normalizeThaiForPdf(val) || '-';
        v.style.fontSize = '12px';
        v.style.color = '#1e293b';
        v.style.lineHeight = '1.55';
        v.style.wordBreak = 'normal';
        v.style.overflowWrap = 'break-word';
        box.appendChild(v);
        return box;
      };

      metaGrid.appendChild(makeMiniCard('พื้นที่เป้าหมาย', p.targetArea || '-'));
      metaGrid.appendChild(makeMiniCard('กลุ่มเป้าหมาย', p.targetAudience || '-'));
      appendBlockWithPagination(metaGrid);

      // Proposal Details
      appendDetailSection('แนวคิดโครงการและกลไกปรับเปลี่ยนพฤติกรรม', p.proposalDetails || '-', {
        bg: '#ffffff',
        border: '#cbd5e1',
        titleColor: '#0f172a',
        textColor: '#334155'
      });

      // 3-Level Participation
      appendDetailSection('กลไกการมีส่วนร่วม 3 ระดับ (นโยบาย / ผู้ปฏิบัติการ / ประชาชน)', p.activityPlan || '-', {
        bg: '#ffffff',
        border: '#cbd5e1',
        titleColor: '#0f172a',
        textColor: '#334155'
      });

      // Behavioral KPIs
      appendDetailSection('ผลลัพธ์ที่คาดหวังและตัวชี้วัดพฤติกรรม', p.behavioralKpi || '-', {
        bg: '#ecfdf5',
        border: '#a7f3d0',
        titleColor: '#065f46',
        textColor: '#064e3b'
      });

      // AI Recommendations
      if (p.aiRecommendations) {
        appendDetailSection('มุมมองสะท้อนและแนวทางการต่อยอดโครงการจากระบบ AI', p.aiRecommendations, {
          bg: '#f0fdf4',
          border: '#86efac',
          titleColor: '#166534',
          textColor: '#14532d'
        });
      }
    }

    // Render all paginated A4 pages to jsPDF (ใช้ JPEG + compress เพื่อไม่ให้หน่วยความจำ/ความยาวสตริงเกินขีดจำกัดเมื่อมีหลายสิบหน้า)
    const totalPages = pages.length;
    const renderScale = totalPages > 12 ? 1.5 : 1.75;
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    for (let idx = 0; idx < totalPages; idx += 1) {
      if (onProgress) {
        onProgress(idx + 1, totalPages);
      }
      // ปล่อยให้ UI อัปเดตข้อความความคืบหน้าและคืนหน่วยความจำระหว่างหน้า
      await new Promise((resolve) => setTimeout(resolve, 0));

      const { page } = pages[idx];
      const footer = document.createElement('div');
      footer.style.borderTop = '1px solid #e2e8f0';
      footer.style.paddingTop = '7px';
      footer.style.paddingBottom = '2px';
      footer.style.display = 'flex';
      footer.style.alignItems = 'center';
      footer.style.justifyContent = 'space-between';
      footer.style.gap = '16px';
      footer.style.width = '100%';
      footer.style.boxSizing = 'border-box';
      footer.style.fontSize = '10px';
      footer.style.lineHeight = '1.55';
      footer.style.color = '#64748b';

      const leftSpan = document.createElement('span');
      leftSpan.textContent = normalizeThaiForPdf(`รายงานผลคะแนนและรายละเอียดทุกโครงการ Hackathon จ.${cleanProvince} (สำหรับผู้ดูแลระบบ)`);
      leftSpan.style.flex = '1';
      leftSpan.style.minWidth = '0';
      leftSpan.style.overflow = 'hidden';
      leftSpan.style.textOverflow = 'ellipsis';
      leftSpan.style.whiteSpace = 'nowrap';
      leftSpan.style.paddingTop = '1px';
      leftSpan.style.paddingBottom = '1px';

      const rightSpan = document.createElement('span');
      rightSpan.textContent = `หน้า ${idx + 1} / ${totalPages}`;
      rightSpan.style.flexShrink = '0';
      rightSpan.style.whiteSpace = 'nowrap';

      footer.appendChild(leftSpan);
      footer.appendChild(rightSpan);
      page.appendChild(footer);

      const canvas = await domToCanvas(page, {
        scale: renderScale,
        backgroundColor: '#ffffff',
        font: embeddedFontCss ? { cssText: embeddedFontCss } : undefined
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.88);
      // คืนหน่วยความจำ GPU/RAM ของ Canvas และ DOM หน้าที่เรนเดอร์เสร็จทันที
      canvas.width = 0;
      canvas.height = 0;
      if (page.parentNode) {
        page.parentNode.removeChild(page);
      }

      if (idx > 0) {
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    const todayStamp = new Date()
      .toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
      .replace(/-/g, '');
    const safeProvince = sanitizeFilenameSegment(cleanProvince);
    const filename = `สรุปทุกโครงการ_Hackathon_จ.${safeProvince}_${todayStamp}.pdf`;

    // ส่งออกผ่าน Blob URL เพื่อรองรับไฟล์หลายสิบหน้าได้อย่างเสถียรในทุกเบราว์เซอร์
    const pdfBlob = pdf.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
  } finally {
    if (stagingRoot.parentNode) {
      stagingRoot.parentNode.removeChild(stagingRoot);
    }
  }
}
