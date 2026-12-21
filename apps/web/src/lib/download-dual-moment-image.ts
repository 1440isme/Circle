import { downloadFileToDevice } from '@/components/ui/MediaPreviewModal';

async function loadImage(url: string) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await image.decode();
  return image;
}

function drawSquare(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
) {
  const crop = Math.min(image.naturalWidth, image.naturalHeight);
  const sourceX = (image.naturalWidth - crop) / 2;
  const sourceY = (image.naturalHeight - crop) / 2;
  context.drawImage(image, sourceX, sourceY, crop, crop, x, y, size, size);
}

export async function downloadDualMomentImage(
  mainUrl: string,
  pipUrl: string,
  corner: number,
  caption: string | null | undefined,
  momentId: string,
  onProgress?: (percent: number | null) => void,
) {
  onProgress?.(15);
  const [main, pip] = await Promise.all([loadImage(mainUrl), loadImage(pipUrl)]);
  onProgress?.(55);
  const canvas = document.createElement('canvas');
  const size = Math.min(main.naturalWidth, main.naturalHeight, 2048);
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');

  drawSquare(context, main, 0, 0, size);
  const inset = size * 0.04;
  const pipSize = size * 0.28;
  const x = corner === 1 || corner === 2 ? size - pipSize - inset : inset;
  const y = corner === 2 || corner === 3 ? size - pipSize - inset : inset;
  context.save();
  context.beginPath();
  context.roundRect(x, y, pipSize, pipSize, pipSize * 0.16);
  context.clip();
  drawSquare(context, pip, x, y, pipSize);
  context.restore();

  if (caption?.trim()) {
    const fontSize = size * 0.034;
    const maxWidth = size - inset * 4;
    context.font = `600 ${fontSize}px sans-serif`;
    const lines: string[] = [];
    let line = '';
    for (const character of caption.trim()) {
      if (character === '\n' || (line && context.measureText(line + character).width > maxWidth)) {
        lines.push(line.trim());
        line = '';
      }
      if (character !== '\n') line += character;
    }
    if (line) lines.push(line.trim());

    const lineHeight = fontSize * 1.3;
    const height = lines.length * lineHeight + inset;
    const captionY = Math.max(inset, size - inset - height);
    context.fillStyle = 'rgba(0, 0, 0, 0.7)';
    context.beginPath();
    context.roundRect(inset, captionY, size - inset * 2, height, fontSize * 0.5);
    context.fill();
    context.fillStyle = 'white';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    lines.forEach((text, index) => {
      context.fillText(text, size / 2, captionY + inset / 2 + lineHeight * (index + 0.5), maxWidth);
    });
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Image export failed'));
    }, 'image/jpeg', 0.96);
  });
  const url = URL.createObjectURL(blob);
  try {
    onProgress?.(85);
    await downloadFileToDevice(url, `moment-${momentId}.jpg`, onProgress);
  } finally {
    URL.revokeObjectURL(url);
  }
}
