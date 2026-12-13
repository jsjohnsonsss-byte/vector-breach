export const SOLID_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aColor;
uniform vec2 uRes;
out vec4 vColor;
void main() {
  vec2 ndc = aPos / uRes * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  vColor = aColor;
}`;

export const SOLID_FS = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() { outColor = vColor; }`;

export class Program {
  readonly handle: WebGLProgram;
  private readonly gl: WebGL2RenderingContext;
  private readonly uniforms = new Map<string, WebGLUniformLocation>();

  constructor(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string) {
    this.gl = gl;
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    const p = gl.createProgram();
    if (!p) throw new Error('createProgram вернул null');
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`Ошибка линковки шейдеров: ${gl.getProgramInfoLog(p) ?? ''}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.handle = p;
  }

  use(): void {
    this.gl.useProgram(this.handle);
  }

  u(name: string): WebGLUniformLocation {
    const cached = this.uniforms.get(name);
    if (cached) return cached;
    const loc = this.gl.getUniformLocation(this.handle, name);
    if (!loc) throw new Error(`Uniform "${name}" не найден`);
    this.uniforms.set(name, loc);
    return loc;
  }

  dispose(): void {
    this.gl.deleteProgram(this.handle);
    this.uniforms.clear();
  }
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('createShader вернул null');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) ?? '';
    gl.deleteShader(sh);
    throw new Error(`Ошибка компиляции шейдера: ${log}`);
  }
  return sh;
}
