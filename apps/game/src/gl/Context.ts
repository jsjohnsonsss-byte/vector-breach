export interface Surface {
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  cssWidth: number;
  cssHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  dpr: number;
}

export function createSurface(canvas: HTMLCanvasElement): Surface {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  }) as WebGL2RenderingContext | null;

  if (!gl) throw new Error('WebGL2 недоступен на этом устройстве');

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(0.019607, 0.019607, 0.031372, 1);

  const surf: Surface = {
    gl, canvas,
    cssWidth: 0, cssHeight: 0,
    pixelWidth: 0, pixelHeight: 0,
    dpr: 1,
  };

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('vb:gl-lost'));
  });

  resize(surf);
  window.addEventListener('resize', () => resize(surf));
  window.addEventListener('orientationchange', () => setTimeout(() => resize(surf), 120));

  return surf;
}

function resize(s: Surface): void {
  const cssW = Math.max(320, window.innerWidth);
  const cssH = Math.max(320, window.innerHeight);

  let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const maxPixels = 2_400_000;
  while (cssW * cssH * dpr * dpr > maxPixels && dpr > 1) dpr -= 0.1;
  dpr = Math.max(1, dpr);

  s.dpr = dpr;
  s.cssWidth = cssW;
  s.cssHeight = cssH;
  s.pixelWidth = Math.floor(cssW * dpr);
  s.pixelHeight = Math.floor(cssH * dpr);

  s.canvas.width = s.pixelWidth;
  s.canvas.height = s.pixelHeight;
  s.canvas.style.width = `${cssW}px`;
  s.canvas.style.height = `${cssH}px`;

  s.gl.viewport(0, 0, s.pixelWidth, s.pixelHeight);
}
