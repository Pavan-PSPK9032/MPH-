/** Shared Canvas helpers for the Daily Verse poster and the Bible Verse Studio. */

export const POSTER_FORMATS = {
  portrait: { width: 1080, height: 1350, label: 'Instagram Portrait' },
  square: { width: 1080, height: 1080, label: 'Instagram Square' },
  story: { width: 1080, height: 1920, label: 'Instagram Story' },
  facebook: { width: 1200, height: 630, label: 'Facebook Landscape' },
  youtube: { width: 1280, height: 720, label: 'YouTube Thumbnail' },
  landscape: { width: 1350, height: 1080, label: 'Landscape' },
  custom: { width: 1080, height: 1350, label: 'Custom Size' }
};

export const FONT_STACK = {
  en: '"Inter", "Noto Sans Telugu", "Noto Sans Devanagari", sans-serif',
  te: '"Noto Sans Telugu", "Inter", sans-serif',
  hi: '"Noto Sans Devanagari", "Inter", sans-serif'
};

/** Some Bible translations already start/end a verse with typographic quotes; remove them so posters do not show double quotes. */
export function stripOuterQuotes(text) {
  return String(text || '').trim().replace(/^[“”"]+\s*/, '').replace(/\s*[“”"]+$/, '');
}

export function loadImage(src, crossOrigin = true) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (crossOrigin && !String(src).startsWith('data:') && !String(src).startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function ensureFonts() {
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    if (document.fonts?.load) {
      await Promise.all([
        document.fonts.load('600 48px "Inter"'),
        document.fonts.load('700 48px "Inter"'),
        document.fonts.load('600 48px "Noto Sans Telugu"'),
        document.fonts.load('600 48px "Noto Sans Devanagari"')
      ]).catch(() => {});
    }
  } catch { /* continue with available fonts */ }
}

/** Draw an image over the whole canvas without stretching (object-fit: cover). Studio options add zoom and crop offsets. */
export function drawCover(ctx, img, w, h, options = {}) {
  if (!img) return;
  const zoom = Math.max(1, Number(options.zoom) || 1);
  const offsetX = Number(options.offsetX) || 0;
  const offsetY = Number(options.offsetY) || 0;
  const scale = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (w - dw) / 2 + offsetX * w, (h - dh) / 2 + offsetY * h, dw, dh);
}

export function wrapLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split(/\n+/);
  const lines = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); continue; }
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !line) {
        // A single word wider than the canvas: break it by characters.
        if (!line && ctx.measureText(candidate).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) { lines.push(chunk); chunk = ch; }
            else chunk += ch;
          }
          line = chunk;
        } else {
          line = candidate;
        }
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Draw a gold cross (fallback logo mark). */
export function drawCross(ctx, cx, cy, size, color = '#f3d27a') {
  const arm = size * 0.22;
  const len = size;
  ctx.fillStyle = color;
  ctx.fillRect(cx - arm / 2, cy - len / 2, arm, len);
  ctx.fillRect(cx - len * 0.36, cy - len * 0.16, len * 0.72, arm);
}

export function drawLogoMark(ctx, logoImg, cx, cy, width, height = width) {
  ctx.save();
  ctx.beginPath();
  if (ctx.ellipse) ctx.ellipse(cx, cy, width / 2, height / 2, 0, 0, Math.PI * 2);
  else ctx.arc(cx, cy, Math.min(width, height) / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 12, 24, 0.55)';
  ctx.fill();
  ctx.lineWidth = Math.max(2, Math.min(width, height) * 0.025);
  ctx.strokeStyle = 'rgba(243, 210, 122, 0.9)';
  ctx.stroke();
  if (logoImg) {
    const maxW = width * 0.78;
    const maxH = height * 0.78;
    const scale = Math.min(maxW / logoImg.width, maxH / logoImg.height);
    const dw = logoImg.width * scale;
    const dh = logoImg.height * scale;
    ctx.drawImage(logoImg, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    drawCross(ctx, cx, cy, Math.min(width, height) * 0.52);
  }
  ctx.restore();
}

export function downloadCanvas(canvas, filename, type = 'image/png', quality = 0.95) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) { reject(new Error('The canvas could not be exported.')); return; }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve();
    }, type, quality);
  });
}

/** Draw a complete verse poster onto a canvas context. Used by the daily verse download. */
export async function drawSimpleVersePoster({ width, height, background, logo, logoUrl, text, reference, note }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const bgImg = await loadImage(background);
  if (bgImg) {
    drawCover(ctx, bgImg, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#1b2a4a'); grad.addColorStop(1, '#0c1020');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = 'rgba(6, 10, 20, 0.48)';
  ctx.fillRect(0, 0, width, height);
  const bottom = ctx.createLinearGradient(0, height * 0.45, 0, height);
  bottom.addColorStop(0, 'rgba(4, 8, 18, 0)');
  bottom.addColorStop(1, 'rgba(4, 8, 18, 0.9)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 0, width, height);
  // Gold frame
  ctx.strokeStyle = 'rgba(243, 210, 122, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(width * 0.035, width * 0.035, width - width * 0.07, height - width * 0.07);

  await ensureFonts();
  const logoImg = await loadImage(logoUrl);
  drawLogoMark(ctx, logoImg, width / 2, height * 0.14, width * 0.11);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3d27a';
  ctx.font = `600 ${Math.round(width * 0.024)}px "Inter", sans-serif`;
  ctx.fillText(String(logo || '').toUpperCase(), width / 2, height * 0.215);

  const fontSize = Math.round(width * 0.058);
  ctx.font = `600 ${fontSize}px ${FONT_STACK.en}`;
  const maxWidth = width * 0.8;
  const lines = wrapLines(ctx, `“${stripOuterQuotes(text)}”`, maxWidth);
  const lineHeight = fontSize * 1.55;
  const total = lines.length * lineHeight;
  let y = height * 0.5 - total / 2 + lineHeight / 2;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#ffffff';
  for (const line of lines) { ctx.fillText(line, width / 2, y); y += lineHeight; }
  ctx.shadowColor = 'transparent';
  ctx.font = `600 ${Math.round(width * 0.03)}px "Inter", sans-serif`;
  ctx.fillStyle = '#f3d27a';
  ctx.fillText(reference || '', width / 2, height * 0.79);
  if (note) {
    ctx.font = `400 ${Math.round(width * 0.022)}px "Inter", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    const noteLines = wrapLines(ctx, note, width * 0.72);
    let ny = height * 0.84;
    for (const line of noteLines.slice(0, 3)) { ctx.fillText(line, width / 2, ny); ny += width * 0.034; }
  }
  return canvas;
}
