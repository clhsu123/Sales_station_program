import { slideSVG } from './artwork.js';

const WIDTH = 1920;
const HEIGHT = 1080;

function withTimeout(start) {
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Slide rendering timed out')), 15000);
    start(resolve, reject);
  }).finally(() => clearTimeout(timer));
}

// Size the SVG before decoding so that Korean text and fine lines rasterize at 1.5x.
async function renderJPEG(svg) {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  if (root.localName !== 'svg') throw new Error('Invalid slide artwork');
  root.setAttribute('width', WIDTH);
  root.setAttribute('height', HEIGHT);
  const source = new XMLSerializer().serializeToString(root);
  const image = new Image();
  const canvas = document.createElement('canvas');
  try {
    await withTimeout((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Could not render slide'));
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
    });
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.drawImage(image, 0, 0, WIDTH, HEIGHT);
    const jpeg = await withTimeout(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
    if (!jpeg || !jpeg.size || jpeg.type !== 'image/jpeg') {
      throw new Error('Could not encode slide');
    }
    return jpeg;
  } finally {
    image.onload = image.onerror = null;
    image.removeAttribute('src');
    // Release the backing store between pages on memory-constrained iPads.
    canvas.width = canvas.height = 0;
  }
}

// A single fixed drawing command is shared by every page. Only image pixels
// enter the PDF. No slide objects, HTML, links or presenter fields are copied.
function imagePDF(images) {
  const parts = [new Blob(['%PDF-1.4\n%', new Uint8Array([255, 255, 255, 255]), '\n'])];
  let position = parts[0].size;
  const offsets = [0];
  function object(...body) {
    const part = new Blob([`${offsets.length} 0 obj\n`, ...body, '\nendobj\n']);
    offsets.push(position);
    parts.push(part);
    position += part.size;
  }

  // 1 Catalog, 2 Pages, 3 drawing stream, then alternating Page and Image objects.
  const kids = images.map((_, i) => `${4 + 2 * i} 0 R`).join(' ');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object(`<< /Type /Pages /Count ${images.length} /Kids [${kids}] >>`);
  const paint = 'q 960 0 0 540 0 0 cm /Slide Do Q\n';
  object(`<< /Length ${paint.length} >>\nstream\n`, paint, 'endstream');
  for (const image of images) {
    const ref = offsets.length + 1;
    object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Contents 3 0 R ',
      `/Resources << /XObject << /Slide ${ref} 0 R >> >> >>`);
    object(`<< /Type /XObject /Subtype /Image /Width ${WIDTH} /Height ${HEIGHT} `,
      '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode ',
      `/Length ${image.size} >>\nstream\n`, image, '\nendstream');
  }
  const count = offsets.length;
  parts.push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) {
    parts.push(String(offset).padStart(10, '0') + ' 00000 n \n');
  }
  parts.push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${position}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

export async function makePDF(pages) {
  if (!Array.isArray(pages) || !pages.length) throw new Error('No customer slides');
  // Check the entire selection before rendering and snapshot the approved artwork
  // before the first asynchronous operation.
  for (const page of pages) {
    if (page?.audience !== 'customer' || page.hidden !== false || page.approved !== true) {
      throw new Error('Unsafe slide selection');
    }
  }
  const artwork = pages.map(page => slideSVG(page));
  const images = [];
  for (const svg of artwork) images.push(await renderJPEG(svg));
  return imagePDF(images);
}
