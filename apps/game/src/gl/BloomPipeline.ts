import { Program } from './Program';
import { RenderTarget } from './RenderTarget';
import { BLUR_FS, BRIGHT_FS, COMPOSITE_FS, QUAD_VS } from './BloomShaders';

const DOWNSCALE = 2;
const THRESHOLD = 0.55;

/**
 * Свой bloom без внешних библиотек: сцена рендерится в буфер, яркие
 * пиксели вытягиваются отдельно, размываются в двух направлениях и
 * складываются с исходной картинкой. Стоимость — два прохода по
 * уменьшенной вчетверо текстуре.
 */
export class BloomPipeline {
  private readonly bright: Program;
  private readonly blur: Program;
  private readonly composite: Program;
  private readonly scene: RenderTarget;
  private readonly halfA: RenderTarget;
  private readonly halfB: RenderTarget;
  private readonly vao: WebGLVertexArrayObject;
  private readonly vbo: WebGLBuffer;
  private readonly uBrightTex: WebGLUniformLocation;
  private readonly uBrightThreshold: WebGLUniformLocation;
  private readonly uBlurTex: WebGLUniformLocation;
  private readonly uBlurDir: WebGLUniformLocation;
  private readonly uCompScene: WebGLUniformLocation;
  private readonly uCompBloom: WebGLUniformLocation;
  private readonly uCompStrength: WebGLUniformLocation;

  private outW = 1;
  private outH = 1;
  private enabled = true;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.bright = new Program(gl, QUAD_VS, BRIGHT_FS);
    this.blur = new Program(gl, QUAD_VS, BLUR_FS);
    this.composite = new Program(gl, QUAD_VS, COMPOSITE_FS);

    this.scene = new RenderTarget(gl);
    this.halfA = new RenderTarget(gl);
    this.halfB = new RenderTarget(gl);

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    if (vao === null || vbo === null) throw new Error('Не удалось создать quad для bloom');

    this.vao = vao;
    this.vbo = vbo;

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.uBrightTex = this.bright.u('uTex');
    this.uBrightThreshold = this.bright.u('uThreshold');
    this.uBlurTex = this.blur.u('uTex');
    this.uBlurDir = this.blur.u('uDir');
    this.uCompScene = this.composite.u('uScene');
    this.uCompBloom = this.composite.u('uBloom');
    this.uCompStrength = this.composite.u('uStrength');
  }

  /** Качество: при просадке fps bloom выключается целиком. */
  setEnabled(on: boolean): void {
    this.enabled = on;
  }

  resize(w: number, h: number): void {
    const ww = Math.max(1, Math.floor(w));
    const hh = Math.max(1, Math.floor(h));
    if (this.outW === ww && this.outH === hh && this.scene.width === ww) return;

    this.outW = ww;
    this.outH = hh;

    this.scene.ensure(ww, hh);
    this.halfA.ensure(ww / DOWNSCALE, hh / DOWNSCALE);
    this.halfB.ensure(ww / DOWNSCALE, hh / DOWNSCALE);
  }

  /** Начало кадра: сцена пишется в буфер, а не на экран. */
  beginScene(): void {
    this.scene.bind();
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  /** Финальная сборка и вывод на экран. */
  present(strength: number): void {
    const gl = this.gl;

    if (this.enabled) {
      gl.disable(gl.BLEND);

      // 1. Вытягиваем яркие пиксели в половинный буфер.
      this.bright.use();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.halfA.framebuffer);
      gl.viewport(0, 0, this.halfA.width, this.halfA.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.scene.texture);
      gl.uniform1i(this.uBrightTex, 0);
      gl.uniform1f(this.uBrightThreshold, THRESHOLD);
      this.drawQuad();

      // 2. Размытие по горизонтали.
      this.blur.use();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.halfB.framebuffer);
      gl.viewport(0, 0, this.halfB.width, this.halfB.height);
      gl.bindTexture(gl.TEXTURE_2D, this.halfA.texture);
      gl.uniform1i(this.uBlurTex, 0);
      gl.uniform2f(this.uBlurDir, 1 / this.halfA.width, 0);
      this.drawQuad();

      // 3. Размытие по вертикали.
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.halfA.framebuffer);
      gl.viewport(0, 0, this.halfA.width, this.halfA.height);
      gl.bindTexture(gl.TEXTURE_2D, this.halfB.texture);
      gl.uniform2f(this.uBlurDir, 0, 1 / this.halfB.height);
      this.drawQuad();

      // 4. Композит: сцена плюс свечение.
      this.composite.use();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.outW, this.outH);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.scene.texture);
      gl.uniform1i(this.uCompScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.halfA.texture);
      gl.uniform1i(this.uCompBloom, 1);
      gl.uniform1f(this.uCompStrength, strength);
      this.drawQuad();

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      return;
    }

    // Bloom выключен: просто показываем сцену.
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.outW, this.outH);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.scene.texture);
    gl.uniform1i(this.uCompScene, this.uCompScene);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  private drawQuad(): void {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    this.bright.dispose();
    this.blur.dispose();
    this.composite.dispose();
    this.scene.dispose();
    this.halfA.dispose();
    this.halfB.dispose();
  }
}
