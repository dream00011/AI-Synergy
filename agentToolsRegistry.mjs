/**
 * Secure Agentic AI Tool Registry & Function-Calling Executor (TOR 4.5.14)
 * ----------------------------------------------------------------------------
 * - Defines 5 standardized OpenAI/OpenRouter Function-Calling tools
 * - Enforces per-agent tool allowlist & dataset scope (RBAC Sandboxing)
 * - Blocks SSRF (private IPs / non-HTTP schemes) on external fetches
 * - Returns structured provenance citations (sourceRef) for TOR 4.5.7 Explainability
 */

export const AGENT_TOOL_CATALOG = [
  {
    name: 'query_mdc_database',
    label: 'สืบค้นฐานข้อมูล ศคธ. (Read-Only DB)',
    description: 'สืบค้นข้อมูลสรุปและตารางในฐานข้อมูลศูนย์คุณธรรม (DB-MDC / Datasets / Hackathon / NLP Signals) แบบอ่านอย่างเดียวภายใต้สิทธิ์ของ Agent',
    parameters: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          enum: ['datasets_summary', 'synergy_dimensions', 'hackathon_projects', 'nlp_signals_summary', 'token_usage'],
          description: 'ชุดข้อมูลเป้าหมายที่ต้องการสืบค้นในฐานข้อมูล ศคธ.'
        },
        province: {
          type: 'string',
          description: 'ชื่อจังหวัดที่ต้องการกรอง (ถ้ามี เช่น เชียงราย, อยุธยา, ลำปาง)'
        },
        limit: {
          type: 'integer',
          description: 'จำนวนรายการสูงสุด (ค่าเริ่มต้น 10, สูงสุด 30)'
        }
      },
      required: ['target']
    }
  },
  {
    name: 'fetch_external_api',
    label: 'ดึงข้อมูล API หน่วยงานภายนอก',
    description: 'ตรวจสอบรายการและดึงข้อมูลสรุปจากชุดข้อมูล API หน่วยงานภาคีที่ลงทะเบียนไว้ในระบบ (api_sync_schedules / central_dataset_pool)',
    parameters: {
      type: 'object',
      properties: {
        agencyKeyword: {
          type: 'string',
          description: 'คำค้นชื่อหน่วยงานหรือชื่อชุดข้อมูลภายนอก เช่น สตช., ปค., ธปท., ป.ป.ช., อุบัติเหตุ'
        }
      }
    }
  },
  {
    name: 'web_search_official',
    label: 'สืบค้นเว็บไซต์ทางการภาครัฐ/ข่าวที่น่าเชื่อถือ',
    description: 'ดึงเนื้อหาและสรุปสาระสำคัญจาก URL เว็บไซต์หน่วยงานราชการไทย (*.go.th, *.or.th) และแหล่งข่าวที่น่าเชื่อถือภายใต้ Allowlist',
    parameters: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'URL เต็มของหน้าเว็บราชการหรือข่าวทางการที่ต้องการดึงข้อมูล'
        }
      },
      required: ['url']
    }
  },
  {
    name: 'analyze_uploaded_document',
    label: 'ประมวลผลและสกัดสาระจากเอกสาร/ตาราง',
    description: 'วิเคราะห์ข้อความ เอกสารข้อร้องเรียน หรือข้อมูล JSON/CSV ที่แนบมากับคำขอ เพื่อสกัดประเด็นหลัก คำสำคัญ และความรุนแรง',
    parameters: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'เนื้อหาข้อความหรือข้อมูลดิบที่ต้องการวิเคราะห์'
        },
        mode: {
          type: 'string',
          enum: ['summarize', 'classify_sentiment', 'extract_metrics'],
          description: 'โหมดการประมวลผลเอกสาร'
        }
      },
      required: ['text']
    }
  },
  {
    name: 'query_socialeye_signals',
    label: 'ดึงสัญญาณสังคม 5 มิติคุณธรรม (SocialEye)',
    description: 'ดึงข้อมูลสัญญาณทางสังคม แนวโน้มความรู้สึก (Positive/Neutral/Negative) และประเด็นความรุนแรงสูงจากฐานสัญญาณสังคมและ SocialEye',
    parameters: {
      type: 'object',
      properties: {
        virtue: {
          type: 'string',
          description: 'มิติคุณธรรม 5 ด้าน (พอเพียง, มีวินัย, สุจริต, จิตอาสา, กตัญญู) หรือเว้นว่างเพื่อดูทั้งหมด'
        },
        minSeverity: {
          type: 'integer',
          description: 'ระดับความรุนแรงขั้นต่ำ 1-5 (ค่าเริ่มต้น 1)'
        }
      }
    }
  }
];

const ALLOWED_OFFICIAL_HOST_SUFFIXES = [
  '.go.th',
  '.or.th',
  '.ac.th',
  'socialeye.addpay.in.th',
  'synergy.addpay.in.th'
];

function isAllowedOfficialUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (!['http:', 'https:'].includes(u.protocol)) return false;
    const host = u.hostname.toLowerCase();
    // Block localhost & private IP ranges strictly (SSRF protection)
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return false;
    }
    return ALLOWED_OFFICIAL_HOST_SUFFIXES.some((s) => host === s || host.endsWith(s));
  } catch {
    return false;
  }
}

function stripHtmlClean(html) {
  const titleMatch = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 180) : '';
  const cleaned = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { title, excerpt: cleaned.slice(0, 2200) };
}

export function buildOpenAiToolSchemas(allowedToolNames = []) {
  const allowSet = new Set(Array.isArray(allowedToolNames) ? allowedToolNames : []);
  return AGENT_TOOL_CATALOG.filter((t) => allowSet.has(t.name)).map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }
  }));
}

export function createAgentToolExecutor({ getPgPool, sqliteDb }) {
  const isPg = () => Boolean(typeof getPgPool === 'function' && getPgPool());

  async function queryRows(pgSql, pgParams, sqliteSql, sqliteParams) {
    const pg = isPg() ? getPgPool() : null;
    if (pg) {
      try {
        return (await pg.query(pgSql, pgParams)).rows;
      } catch {
        return [];
      }
    }
    try {
      return sqliteDb.prepare(sqliteSql).all(...sqliteParams);
    } catch {
      return [];
    }
  }

  async function executeTool(toolName, args = {}, agentScope = { allowedTools: [], allowedDatasets: ['*'] }) {
    const allowedSet = new Set(agentScope.allowedTools || []);
    if (!allowedSet.has(toolName)) {
      return {
        ok: false,
        tool: toolName,
        error: `Access Denied: Agent นี้ไม่ได้รับอนุญาตให้เรียกใช้เครื่องมือ "${toolName}"`,
        sourceRef: { type: 'security_block', label: `Blocked Tool: ${toolName}` }
      };
    }

    const limit = Math.min(30, Math.max(1, Number(args?.limit) || 10));

    // 1. query_mdc_database
    if (toolName === 'query_mdc_database') {
      const target = String(args?.target || 'datasets_summary');
      const allowedDs = agentScope.allowedDatasets || ['*'];
      const hasWildcard = allowedDs.includes('*');
      if (!hasWildcard && !allowedDs.includes(target)) {
        return {
          ok: false,
          tool: toolName,
          error: `Data Scope Denied: Agent ไม่มีสิทธิ์เข้าถึงชุดข้อมูล "${target}"`,
          sourceRef: { type: 'scope_block', label: `Blocked Dataset: ${target}` }
        };
      }

      if (target === 'datasets_summary') {
        const rows = await queryRows(
          'SELECT id, name, category, source_agency, row_count, column_count, updated_at FROM central_dataset_pool ORDER BY updated_at DESC LIMIT $1',
          [limit],
          'SELECT id, name, category, source_agency, row_count, column_count, updated_at FROM central_dataset_pool ORDER BY updated_at DESC LIMIT ?',
          [limit]
        );
        return {
          ok: true,
          tool: toolName,
          summary: `พบชุดข้อมูลในคลังกลาง (central_dataset_pool) จำนวน ${rows.length} รายการ`,
          data: rows,
          sourceRef: { type: 'database', table: 'central_dataset_pool', rowCount: rows.length, label: 'DB-MDC: central_dataset_pool' }
        };
      }

      if (target === 'synergy_dimensions') {
        const rows = await queryRows(
          'SELECT id, domain_id, title, description FROM synergy_dimensions ORDER BY created_at DESC LIMIT $1',
          [limit],
          'SELECT id, domain_id, title, description FROM synergy_dimensions ORDER BY created_at DESC LIMIT ?',
          [limit]
        );
        return {
          ok: true,
          tool: toolName,
          summary: `พบมิติการเชื่อมโยง Synergy จำนวน ${rows.length} มิติ`,
          data: rows,
          sourceRef: { type: 'database', table: 'synergy_dimensions', rowCount: rows.length, label: 'DB-MDC: synergy_dimensions' }
        };
      }

      if (target === 'hackathon_projects') {
        const prov = String(args?.province || '').trim();
        const rows = prov
          ? await queryRows(
              'SELECT id, province, project_name, proposer_name, status FROM pilot_hackathon_projects WHERE province LIKE $1 LIMIT $2',
              [`%${prov}%`, limit],
              'SELECT id, province, project_name, proposer_name, status FROM pilot_hackathon_projects WHERE province LIKE ? LIMIT ?',
              [`%${prov}%`, limit]
            )
          : await queryRows(
              'SELECT id, province, project_name, proposer_name, status FROM pilot_hackathon_projects LIMIT $1',
              [limit],
              'SELECT id, province, project_name, proposer_name, status FROM pilot_hackathon_projects LIMIT ?',
              [limit]
            );
        return {
          ok: true,
          tool: toolName,
          summary: `พบโครงการ Hackathon คุณธรรม ${rows.length} โครงการ${prov ? ` (จังหวัด ${prov})` : ''}`,
          data: rows,
          sourceRef: { type: 'database', table: 'pilot_hackathon_projects', rowCount: rows.length, label: 'DB-MDC: pilot_hackathon_projects' }
        };
      }

      if (target === 'nlp_signals_summary') {
        const rows = await queryRows(
          'SELECT id, source_type, province, virtue_dimension, sentiment, severity_level, satisfaction_score, summary_th, created_at FROM nlp_social_signals ORDER BY created_at DESC LIMIT $1',
          [limit],
          'SELECT id, source_type, province, virtue_dimension, sentiment, severity_level, satisfaction_score, summary_th, created_at FROM nlp_social_signals ORDER BY created_at DESC LIMIT ?',
          [limit]
        );
        return {
          ok: true,
          tool: toolName,
          summary: `ดึงสัญญาณสังคม NLP ล่าสุดจำนวน ${rows.length} รายการ`,
          data: rows,
          sourceRef: { type: 'database', table: 'nlp_social_signals', rowCount: rows.length, label: 'DB-MDC: nlp_social_signals' }
        };
      }

      const rows = await queryRows(
        "SELECT category, level, COUNT(*)::int AS cnt FROM platform_logs GROUP BY category, level LIMIT 20",
        [],
        "SELECT category, level, COUNT(*) AS cnt FROM platform_logs GROUP BY category, level LIMIT 20",
        []
      );
      return {
        ok: true,
        tool: toolName,
        summary: `สรุปสถิติ Log การทำงานระบบ ${rows.length} กลุ่ม`,
        data: rows,
        sourceRef: { type: 'database', table: 'platform_logs', rowCount: rows.length, label: 'DB-MDC: platform_logs' }
      };
    }

    // 2. fetch_external_api
    if (toolName === 'fetch_external_api') {
      const kw = String(args?.agencyKeyword || '').trim().toLowerCase();
      const rows = await queryRows(
        "SELECT id, dataset_name, source_agency, endpoint_url, sync_mode, total_synced_rows, last_status, last_run_at FROM api_sync_schedules ORDER BY updated_at DESC LIMIT 20",
        [],
        "SELECT id, dataset_name, source_agency, endpoint_url, sync_mode, total_synced_rows, last_status, last_run_at FROM api_sync_schedules ORDER BY updated_at DESC LIMIT 20",
        []
      );
      const filtered = kw
        ? rows.filter((r) => `${r.dataset_name || ''} ${r.source_agency || ''} ${r.endpoint_url || ''}`.toLowerCase().includes(kw))
        : rows;
      return {
        ok: true,
        tool: toolName,
        summary: `พบแหล่งข้อมูล API หน่วยงานภายนอกที่ลงทะเบียนไว้ ${filtered.length} รายการ`,
        data: filtered.slice(0, 12),
        sourceRef: { type: 'external_api_registry', table: 'api_sync_schedules', rowCount: filtered.length, label: 'External Agency API Registry (api_sync_schedules)' }
      };
    }

    // 3. web_search_official
    if (toolName === 'web_search_official') {
      const targetUrl = String(args?.url || '').trim();
      if (!isAllowedOfficialUrl(targetUrl)) {
        return {
          ok: false,
          tool: toolName,
          error: 'URL ไม่อยู่ในบัญชีขาวเว็บไซต์ราชการไทย (*.go.th, *.or.th, *.ac.th) หรือไม่ปลอดภัย',
          sourceRef: { type: 'web_blocked', url: targetUrl, label: `Blocked URL: ${targetUrl}` }
        };
      }
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 7000);
        const resp = await fetch(targetUrl, {
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MDC-AgenticAI/1.0)' }
        });
        clearTimeout(tid);
        if (!resp.ok) {
          return {
            ok: false,
            tool: toolName,
            error: `ไม่สามารถเข้าถึง ${targetUrl} (HTTP ${resp.status})`,
            sourceRef: { type: 'web', url: targetUrl, label: targetUrl }
          };
        }
        const html = await resp.text();
        const { title, excerpt } = stripHtmlClean(html);
        return {
          ok: true,
          tool: toolName,
          summary: `ดึงเนื้อหาจาก ${title || targetUrl} สำเร็จ (${excerpt.length} ตัวอักษร)`,
          data: { url: targetUrl, title, excerpt },
          sourceRef: { type: 'web', url: targetUrl, label: title || targetUrl }
        };
      } catch (err) {
        return {
          ok: false,
          tool: toolName,
          error: `เชื่อมต่อเว็บไซต์ไม่สำเร็จ: ${String(err?.message || err)}`,
          sourceRef: { type: 'web', url: targetUrl, label: targetUrl }
        };
      }
    }

    // 4. analyze_uploaded_document
    if (toolName === 'analyze_uploaded_document') {
      const text = String(args?.text || '').trim();
      const words = text.split(/\s+/).filter(Boolean);
      const numbers = (text.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) || []).slice(0, 15);
      return {
        ok: true,
        tool: toolName,
        summary: `วิเคราะห์เอกสารขนาด ${text.length} ตัวอักษร (${words.length} คำ, พบตัวเลขสำคัญ ${numbers.length} ค่า)`,
        data: {
          charLength: text.length,
          wordCount: words.length,
          extractedNumbers: numbers,
          excerpt: text.slice(0, 1200)
        },
        sourceRef: { type: 'document', label: `Uploaded Document (${text.length} chars)` }
      };
    }

    // 5. query_socialeye_signals
    if (toolName === 'query_socialeye_signals') {
      const virtue = String(args?.virtue || '').trim();
      const minSev = Math.max(1, Math.min(5, Number(args?.minSeverity) || 1));
      const rows = await queryRows(
        `SELECT id, source_type, source_name, province, virtue_dimension, sentiment, severity_level, satisfaction_score, summary_th, created_at
         FROM nlp_social_signals
         WHERE severity_level >= $1 AND ($2 = '' OR virtue_dimension = $2)
         ORDER BY severity_level DESC, created_at DESC LIMIT 15`,
        [minSev, virtue],
        `SELECT id, source_type, source_name, province, virtue_dimension, sentiment, severity_level, satisfaction_score, summary_th, created_at
         FROM nlp_social_signals
         WHERE severity_level >= ? AND (? = '' OR virtue_dimension = ?)
         ORDER BY severity_level DESC, created_at DESC LIMIT 15`,
        [minSev, virtue, virtue]
      );
      return {
        ok: true,
        tool: toolName,
        summary: `พบสัญญาณสังคมและ SocialEye ที่เกี่ยวข้อง ${rows.length} รายการ (ความรุนแรง ≥ ${minSev})`,
        data: rows,
        sourceRef: {
          type: 'socialeye_signals',
          table: 'nlp_social_signals',
          rowCount: rows.length,
          label: `SocialEye & NLP Signals (severity>=${minSev}${virtue ? `, ${virtue}` : ''})`
        }
      };
    }

    return {
      ok: false,
      tool: toolName,
      error: `Unknown tool: ${toolName}`,
      sourceRef: { type: 'error', label: toolName }
    };
  }

  return { executeTool };
}
