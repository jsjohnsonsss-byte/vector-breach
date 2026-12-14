/** Цель рендера: текстура + фреймбуфер с ленивым пересозданием. */
export class RenderTarget {
  private fb: WebGLFramebuffer | null = null;
  private tex: WebGLTexture | null = null;
  width = 0;
  height = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  ensure(w: number, h: number): void {
    const ww = Math.max(1, Math.floor(w));
    const hh = Math.max(1, Math.floor(h));
    if (this.fb !== null && this.width === ww && this.height === hh) return;

    this.dispose();

    const gl = this.gl;
    const tex = gl.createTexture();
    const fb = gl.createFramebuffer();
    if (tex === null || fb === null) throw new Error('Не удалось создать render target');

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ww, hh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    this.tex = tex;
    this.fb = fb;
    this.width = ww;
    this.height = hh;
  }

  get texture(): WebGLTexture {
    if (this.tex === null) throw new Error('render target не создан');
    return this.tex;
  }

  get framebuffer(): WebGLFramebuffer {
    if (this.fb === null) throw new Error('render target не создан');
    return this.fb;
  }

  bind(): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.framebuffer);
    this.gl.viewport(0, 0, this.width, this.height);
  }

  dispose(): void {
    const gl = this.gl;
    if (this.tex !== null) gl.deleteTexture(this.tex);
    if (this.fb !== null) gl.deleteFramebuffer(this.fb);
    this.tex = null;
    this.fb = null;
    this.width = 0;
    this.height = 0;
  }
}
