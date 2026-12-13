import type { Program } from './Program';

const FLOATS_PER_VERT = 6;
const STRIDE = FLOATS_PER_VERT * 4;

export type BlendMode = 'add' | 'normal';

export class Batch {
  private readonly gl: WebGL2RenderingContext;
  private readonly prog: Program;
  private readonly data: Float32Array;
  private readonly cap: number;
  private readonly vao: WebGLVertexArrayObject;
  private readonly vbo: WebGLBuffer;
  private readonly uRes: WebGLUniformLocation;

  private count = 0;
  drawCalls = 0;

  constructor(gl: WebGL2RenderingContext, prog: Program, maxVerts: number) {
    this.gl = gl;
    this.prog = prog;
    this.cap = maxVerts;
    this.data = new Float32Array(maxVerts * FLOATS_PER_VERT);

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    if (!vao || !vbo) throw new Error('Не удалось создать GL-буферы');

    this.vao = vao;
    this.vbo = vbo;

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, STRIDE, 8);
    gl.bindVertexArray(null);

    this.uRes = prog.u('uRes');
  }

  get vertexCount(): number {
    return this.count;
  }

  begin(): void {
    this.count = 0;
    this.drawCalls = 0;
  }

  private v(x: number, y: number, r: number, g: number, b: number, a: number): void {
    if (this.count >= this.cap) return;
    const i = this.count * FLOATS_PER_VERT;
    const d = this.data;
    d[i] = x; d[i + 1] = y;
    d[i + 2] = r; d[i + 3] = g; d[i + 4] = b; d[i + 5] = a;
    this.count++;
  }

  addTri(
    x0: number, y0: number,
    x1: number, y1: number,
    x2: number, y2: number,
    r: number, g: number, b: number, a: number,
  ): void {
    this.v(x0, y0, r, g, b, a);
    this.v(x1, y1, r, g, b, a);
    this.v(x2, y2, r, g, b, a);
  }

  addQuad(
    x0: number, y0: number,
    x1: number, y1: number,
    x2: number, y2: number,
    x3: number, y3: number,
    r: number, g: number, b: number, a: number,
  ): void {
    this.addTri(x0, y0, x1, y1, x2, y2, r, g, b, a);
    this.addTri(x0, y0, x2, y2, x3, y3, r, g, b, a);
  }

  addConvexFan(
    cx: number, cy: number,
    pts: Float64Array, n: number,
    r: number, g: number, b: number, a: number,
  ): void {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.addTri(cx, cy, pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1], r, g, b, a);
    }
  }

  flush(mode: BlendMode, viewW: number, viewH: number): void {
    if (this.count === 0) return;
    const gl = this.gl;

    this.prog.use();
    gl.uniform2f(this.uRes, viewW, viewH);

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * FLOATS_PER_VERT);

    if (mode === 'add') gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.drawArrays(gl.TRIANGLES, 0, this.count);
    this.drawCalls++;
    gl.bindVertexArray(null);
  }
}
