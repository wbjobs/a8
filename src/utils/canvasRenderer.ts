import type { DrawElement, Viewport, Point } from '@/../shared/types';

export function screenToWorld(
  screenX: number,
  screenY: number,
  viewport: Viewport,
  canvasRect: DOMRect
): Point {
  return {
    x: (screenX - canvasRect.left - viewport.x) / viewport.scale,
    y: (screenY - canvasRect.top - viewport.y) / viewport.scale,
  };
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  viewport: Viewport,
  canvasRect: DOMRect
): Point {
  return {
    x: worldX * viewport.scale + viewport.x + canvasRect.left,
    y: worldY * viewport.scale + viewport.y + canvasRect.top,
  };
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  gridSize: number = 50
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.1)';
  ctx.lineWidth = 1;

  const startX = Math.floor(-viewport.x / viewport.scale / gridSize) * gridSize;
  const startY = Math.floor(-viewport.y / viewport.scale / gridSize) * gridSize;
  const endX = startX + width / viewport.scale + gridSize * 2;
  const endY = startY + height / viewport.scale + gridSize * 2;

  for (let x = startX; x < endX; x += gridSize) {
    const screenX = x * viewport.scale + viewport.x;
    ctx.beginPath();
    ctx.moveTo(screenX, 0);
    ctx.lineTo(screenX, height);
    ctx.stroke();
  }

  for (let y = startY; y < endY; y += gridSize) {
    const screenY = y * viewport.scale + viewport.y;
    ctx.beginPath();
    ctx.moveTo(0, screenY);
    ctx.lineTo(width, screenY);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  element: DrawElement,
  viewport: Viewport
): void {
  if (element.points.length === 0) return;

  ctx.save();

  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.scale, viewport.scale);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = element.color;
  ctx.lineWidth = element.width;
  ctx.globalAlpha = element.opacity ?? 1;

  if (element.type === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
  }

  ctx.beginPath();
  ctx.moveTo(element.points[0].x, element.points[0].y);

  for (let i = 1; i < element.points.length; i++) {
    const xc = (element.points[i].x + element.points[i - 1].x) / 2;
    const yc = (element.points[i].y + element.points[i - 1].y) / 2;
    ctx.quadraticCurveTo(element.points[i - 1].x, element.points[i - 1].y, xc, yc);
  }

  if (element.points.length === 1) {
    ctx.arc(element.points[0].x, element.points[0].y, element.width / 2, 0, Math.PI * 2);
    ctx.fillStyle = element.color;
    ctx.fill();
  } else {
    ctx.stroke();
  }

  ctx.restore();
}

export function drawShape(
  ctx: CanvasRenderingContext2D,
  element: DrawElement,
  viewport: Viewport
): void {
  if (element.points.length < 2) return;

  const start = element.points[0];
  const end = element.points[element.points.length - 1];

  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.scale, viewport.scale);
  ctx.strokeStyle = element.color;
  ctx.lineWidth = element.width;
  ctx.globalAlpha = element.opacity ?? 1;

  ctx.beginPath();

  switch (element.shapeType) {
    case 'rectangle':
      ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y);
      break;
    case 'circle': {
      const radius = Math.hypot(end.x - start.x, end.y - start.y);
      ctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
      break;
    }
    case 'line':
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      break;
    case 'arrow': {
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      const angle = Math.atan2(end.y - start.y, end.x - start.x);
      const arrowLength = 15;
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(
        end.x - arrowLength * Math.cos(angle - Math.PI / 6),
        end.y - arrowLength * Math.sin(angle - Math.PI / 6)
      );
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(
        end.x - arrowLength * Math.cos(angle + Math.PI / 6),
        end.y - arrowLength * Math.sin(angle + Math.PI / 6)
      );
      break;
    }
  }

  ctx.stroke();
  ctx.restore();
}

export function renderAllElements(
  ctx: CanvasRenderingContext2D,
  elements: DrawElement[],
  viewport: Viewport,
  width: number,
  height: number
): void {
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, height);

  drawGrid(ctx, width, height, viewport);

  elements.forEach((element) => {
    if (element.type === 'shape') {
      drawShape(ctx, element, viewport);
    } else {
      drawElement(ctx, element, viewport);
    }
  });
}

export function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  name: string,
  viewport: Viewport
): void {
  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.scale, viewport.scale);

  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 12, y + 4);
  ctx.lineTo(x + 8, y + 8);
  ctx.lineTo(x + 4, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const padding = 6;
  const fontSize = 12;
  ctx.font = `${fontSize}px JetBrains Mono, monospace`;
  const textWidth = ctx.measureText(name).width;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + 12, y - 18, textWidth + padding * 2, fontSize + padding, 4);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, x + 12 + padding, y - 18 + fontSize + padding / 2 - 2);

  ctx.restore();
}

export function getCanvasAsDataURL(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpeg' = 'png',
  quality: number = 0.92
): string {
  return canvas.toDataURL(`image/${format}`, quality);
}
