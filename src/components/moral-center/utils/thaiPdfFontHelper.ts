/**
 * Shared Thai PDF Typography, Normalization & Self-Hosted WebFont Embedder
 *
 * แก้ปัญหาสระ/วรรณยุกต์ภาษาไทยเพี้ยนหรือยึกยือเมื่อ Export PDF ด้วย modern-screenshot (SVG foreignObject):
 * 1. โหลดไฟล์ฟอนต์ Noto Sans Thai (Variable WOFF2 100-900) จาก self-hosted `/fonts/*.woff2`
 *    แล้วแปลงเป็น `data:font/woff2;base64,...` ฝังตรงใน `<style>` ของ SVG (ไม่ติด CORS, ไม่หลุดเป็นฟอนต์ระบบ)
 * 2. จัดระเบียบลำดับสระและวรรณยุกต์ภาษาไทย (NFC, สระอำ, สลับลำดับวรรณยุกต์-สระบน, ตัดอักขระล่องหน)
 * 3. ตั้งค่า lang="th", OpenType mark/mkmk, letter-spacing: 0px และ word-break: normal เพื่อไม่ให้สระแตกจากพยัญชนะ
 */

const THAI_FONT_URL = '/fonts/noto-sans-thai-thai.woff2';
const LATIN_FONT_URL = '/fonts/noto-sans-thai-latin.woff2';

const THAI_UNICODE_RANGE = 'U+02D7, U+0303, U+0331, U+0E01-0E5B, U+200C-200D, U+25CC';
const LATIN_UNICODE_RANGE =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

export const THAI_PDF_FONT_FAMILY = "'Noto Sans Thai', 'Prompt', 'Kanit', sans-serif";

interface CachedFontDataUrls {
  thaiDataUrl: string;
  latinDataUrl: string;
}

let cachedFontDataUrlsPromise: Promise<CachedFontDataUrls | null> | null = null;
const cachedCssByAliases = new Map<string, string>();

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    let binary = '';
    for (let j = 0; j < slice.length; j += 1) {
      binary += String.fromCharCode(slice[j]);
    }
    parts.push(binary);
  }
  return btoa(parts.join(''));
}

async function fetchFontAsDataUrl(url: string): Promise<string> {
  const resp = await fetch(url, { credentials: 'same-origin', cache: 'force-cache' });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} while loading ${url}`);
  }
  const buf = await resp.arrayBuffer();
  const base64 = arrayBufferToBase64(buf);
  return `data:font/woff2;base64,${base64}`;
}

async function loadLocalThaiFontDataUrls(): Promise<CachedFontDataUrls | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  if (!cachedFontDataUrlsPromise) {
    cachedFontDataUrlsPromise = (async () => {
      try {
        const [thaiDataUrl, latinDataUrl] = await Promise.all([
          fetchFontAsDataUrl(THAI_FONT_URL),
          fetchFontAsDataUrl(LATIN_FONT_URL)
        ]);
        return { thaiDataUrl, latinDataUrl };
      } catch (err) {
        console.warn('[thaiPdfFontHelper] Failed to load local WOFF2 fonts:', err);
        cachedFontDataUrlsPromise = null;
        return null;
      }
    })();
  }
  return cachedFontDataUrlsPromise;
}

function buildFontFaceRulesForFamily(familyName: string, dataUrls: CachedFontDataUrls): string {
  return [
    `@font-face {`,
    `  font-family: '${familyName}';`,
    `  font-style: normal;`,
    `  font-weight: 100 900;`,
    `  font-stretch: 100%;`,
    `  font-display: block;`,
    `  src: url('${dataUrls.thaiDataUrl}') format('woff2');`,
    `  unicode-range: ${THAI_UNICODE_RANGE};`,
    `}`,
    `@font-face {`,
    `  font-family: '${familyName}';`,
    `  font-style: normal;`,
    `  font-weight: 100 900;`,
    `  font-stretch: 100%;`,
    `  font-display: block;`,
    `  src: url('${dataUrls.latinDataUrl}') format('woff2');`,
    `  unicode-range: ${LATIN_UNICODE_RANGE};`,
    `}`
  ].join('\n');
}

/**
 * สร้างข้อความ `@font-face` CSS แบบฝัง base64 WOFF2 สำหรับส่งเข้า `domToCanvas(..., { font: { cssText } })`
 * ทำการ cache ในหน่วยความจำเพื่อความเร็วเมื่อสร้าง PDF หลายสิบหน้า
 */
export async function getEmbeddedThaiFontCssText(options?: {
  includeDashboardAliases?: boolean;
}): Promise<string> {
  const families = options?.includeDashboardAliases
    ? ['Noto Sans Thai', 'Prompt', 'Kanit', 'Inter']
    : ['Noto Sans Thai'];
  const cacheKey = families.join('|');
  const hit = cachedCssByAliases.get(cacheKey);
  if (hit) return hit;

  const dataUrls = await loadLocalThaiFontDataUrls();
  if (!dataUrls) return '';

  const cssText = families
    .map((fam) => buildFontFaceRulesForFamily(fam, dataUrls))
    .join('\n');
  cachedCssByAliases.set(cacheKey, cssText);
  return cssText;
}

/**
 * รอให้เบราว์เซอร์โหลดฟอนต์ Noto Sans Thai ครบน้ำหนักที่ใช้จริงก่อนวัดความสูงหน้าและเรนเดอร์ PDF
 */
export async function ensureThaiFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load('400 14px "Noto Sans Thai"'),
      document.fonts.load('600 14px "Noto Sans Thai"'),
      document.fonts.load('700 14px "Noto Sans Thai"'),
      document.fonts.load('800 18px "Noto Sans Thai"')
    ]);
    if (document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // ignore font loading errors gracefully
  }
}

/**
 * จัดระเบียบสระและวรรณยุกต์ภาษาไทยให้อยู่ในรูปแบบมาตรฐาน Unicode NFC ที่ถูกต้องตามหลัก OpenType
 * ป้องกันอาการสระลอย สระซ้อนทับ วงกลมประ (◌) หรืออักขระยึกยือในไฟล์ PDF
 */
export function normalizeThaiForPdf(text?: string | null): string {
  if (!text) return '';
  let normalized = String(text);

  if (typeof normalized.normalize === 'function') {
    normalized = normalized.normalize('NFC');
  }

  // 1. ตัดอักขระควบคุม/อักขระล่องหนที่ทำให้ HarfBuzz แยกพยัญชนะออกจากสระใน SVG foreignObject
  normalized = normalized.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\u200C\u200D\uFEFF\u00AD]/g, '');

  // 2. รวมสระอำที่ถูกแยกเป็น นิคหิต (\u0E4D) + สระอา (\u0E32) และจัดลำดับวรรณยุกต์ให้อยู่หน้าสระอำเสมอ (เช่น น + ้ + ำ)
  normalized = normalized
    .replace(/\u0E4D([\u0E48-\u0E4B])\u0E32/g, '$1\u0E33')
    .replace(/([\u0E48-\u0E4B])\u0E4D\u0E32/g, '$1\u0E33')
    .replace(/\u0E4D\u0E32/g, '\u0E33')
    .replace(/\u0E33([\u0E48-\u0E4B])/g, '$1\u0E33');

  // 3. แก้ลำดับวรรณยุกต์ที่ถูกพิมพ์สลับก่อนสระบน/ล่าง (เช่น ท + ่ + ี -> ท + ี + ่)
  normalized = normalized.replace(/([\u0E48-\u0E4B])([\u0E31\u0E34-\u0E3A])/g, '$2$1');

  // 4. ลบสระบน/ล่างหรือวรรณยุกต์ตัวเดียวกันที่พิมพ์ซ้ำติดกันโดยไม่ตั้งใจ (เช่น ีี, ่่)
  normalized = normalized.replace(/([\u0E31\u0E34-\u0E3A\u0E47-\u0E4E])\1+/g, '$1');

  return normalized;
}

/**
 * กำหนดคุณสมบัติ CSS สำหรับการเรนเดอร์ตัวอักษรและสระภาษาไทยใน SVG foreignObject ให้คมชัดไม่เพี้ยน
 */
export function applyThaiPdfTypographyStyle(el: HTMLElement): void {
  el.setAttribute('lang', 'th');
  el.style.fontFamily = THAI_PDF_FONT_FAMILY;
  el.style.letterSpacing = '0px';
  el.style.wordSpacing = 'normal';
  el.style.fontKerning = 'normal';
  el.style.fontVariantLigatures = 'normal';
  el.style.fontFeatureSettings = '"kern" 1, "mark" 1, "mkmk" 1';
  el.style.textRendering = 'geometricPrecision';
  el.style.wordBreak = 'normal';
  el.style.overflowWrap = 'break-word';
  el.style.setProperty('-webkit-font-smoothing', 'antialiased');
}
