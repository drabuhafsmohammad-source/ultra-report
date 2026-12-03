const DEVICE_TOKEN_KEY = 'ultra_report_device_token_v1';
const DEVICE_HASH_CACHE_KEY = 'ultra_report_device_hash_cache_v1';

function getOrCreateLocalDeviceToken(): string {
  try {
    const existing = localStorage.getItem(DEVICE_TOKEN_KEY);
    if (existing) return existing;
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_TOKEN_KEY, generated);
    return generated;
  } catch {
    return 'dev_volatile';
  }
}

function getCanvasSignal(): string {
  try {
    if (typeof document === 'undefined') return 'no-dom';
    const canvas = document.createElement('canvas');
    canvas.width = 220;
    canvas.height = 40;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-2d';
    ctx.textBaseline = 'top';
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(4, 4, 80, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('UltraReport-BD-USG', 8, 8);
    return canvas.toDataURL().slice(-64);
  } catch {
    return 'canvas-err';
  }
}

function getWebglRendererSignal(): string {
  try {
    if (typeof document === 'undefined') return 'no-dom';
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl || !(gl instanceof WebGLRenderingContext)) return 'no-webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return String(gl.getParameter(gl.RENDERER) || 'webgl');
    return `${gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)}|${gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}`;
  } catch {
    return 'webgl-err';
  }
}

async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback deterministic FNV-1a mix below
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 7);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Generates a browser+hardware signal hash used to prevent repeated 30-day free trials
 * from the same PC/browser (even across Incognito or different Gmail accounts).
 */
export async function computeDeviceFingerprintHash(): Promise<string> {
  try {
    const cached = localStorage.getItem(DEVICE_HASH_CACHE_KEY);
    if (cached && cached.length >= 16) return cached;
  } catch {
    // ignore
  }

  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const scr = typeof screen !== 'undefined' ? screen : null;
  const tz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || ''
      : '';

  const hardwareSignal = [
    nav?.platform || '',
    String(nav?.hardwareConcurrency || ''),
    String((nav as Navigator & { deviceMemory?: number } | null)?.deviceMemory || ''),
    nav?.language || '',
    scr ? `${scr.width}x${scr.height}x${scr.colorDepth}` : '',
    tz,
    getCanvasSignal(),
    getWebglRendererSignal(),
  ].join('||');

  const hwHash = await sha256Hex(hardwareSignal);
  try {
    // Also ensure local persistent device token exists for secondary cookie/storage trace
    getOrCreateLocalDeviceToken();
    localStorage.setItem(DEVICE_HASH_CACHE_KEY, hwHash);
  } catch {
    // ignore
  }
  return hwHash;
}
