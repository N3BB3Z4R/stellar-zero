// Sombreadores por adelantado. Montar un mapa cuesta segundos y hasta entonces no se sabe qué tuberías pedirá; pero son las mismas de la última vez. Aquí se guardan enteras (código, distribución y estado) y se piden nada más tener la gráfica, a la vez que se monta. Cuando three pide una que ya está, se le da esa.
// Salen de dos sitios: lo que este navegador aprendió la última vez que cargó el mapa y, si no hay nada, lo que viene con el juego (public/recetas, lo hace tools/shots/recetas.ts). Una receta vieja no estropea nada: nadie la pide y three compila la suya.
type Receta = [v: number, f: number, l: number, e: number];
/** Textos sin repetir y, por tubería, qué textos lleva. */
export interface Libro { c: string[]; t: Receta[]; /** Aprendido al cambiar de mapa: solo lo que no estaba ya. */ parcial?: boolean; /** Cuáles de las comunes (base.rec) usa este mapa. */ b?: number[] }
type Tuberia = GPURenderPipeline; const A_LA_VEZ = 10, CAJA = 'recetas-1';
/** Las que vienen con el juego (public/recetas): Firefox en calidad alta, que es donde compilar se nota. Pedir otras solo dejaría un 404 en la consola. */
const VIENEN = new Set(['q2f']);
const cose = async (r: Response) => JSON.parse(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).text()) as Libro;
class Recetas {
  private d?: GPUDevice; private ids = new Map<string, number>(); private txt: string[] = [];
  private cod = new WeakMap<object, number>(); private lay = new WeakMap<object, string>(); private pls = new WeakMap<object, number>(); private capas = new Map<number, GPUPipelineLayout>(); private mods = new Map<number, GPUShaderModule>();
  /** Adelantadas (promesa y, al acabar, la tubería) y todas las que ya ha pedido alguien. */ private listas = new Map<string, { p: Promise<Tuberia>; v?: Tuberia }>(); private vistas = new Set<string>();
  private quiere?: { id: string; q: number }; private vez = 0; private mapa: Receta[] = []; private primero = true; /** Para las pruebas. */ cuenta = { adelantadas: 0, pedidas: 0, aciertos: 0, de: '' };
  private n(s: string) { let i = this.ids.get(s); if (i === undefined) { this.ids.set(s, (i = this.txt.length)); this.txt.push(s); } return i; }
  private crudo!: { mod: GPUDevice['createShaderModule']; bgl: GPUDevice['createBindGroupLayout']; pl: GPUDevice['createPipelineLayout']; asi: GPUDevice['createRenderPipelineAsync']; sin: GPUDevice['createRenderPipeline'] };
  /** Se engancha a la gráfica recién creada. */
  engancha(d: GPUDevice) {
    this.d = d; const o = (this.crudo = { mod: d.createShaderModule.bind(d), bgl: d.createBindGroupLayout.bind(d), pl: d.createPipelineLayout.bind(d), asi: d.createRenderPipelineAsync.bind(d), sin: d.createRenderPipeline.bind(d) });
    d.createShaderModule = (q) => { const m = o.mod(q); this.cod.set(m, this.n(q.code)); return m; };
    d.createBindGroupLayout = (q) => { const m = o.bgl(q); this.lay.set(m, JSON.stringify(q.entries)); return m; };
    d.createPipelineLayout = (q) => { const m = o.pl(q), L = [...q.bindGroupLayouts].map((b) => b && this.lay.get(b)); if (L.every((x) => x)) this.pls.set(m, this.n('[' + L.join() + ']')); return m; };
    d.createRenderPipelineAsync = (q) => { const r = this.receta(q); if (!r) return o.asi(q); const h = this.apunta(r); return h ? h.p.catch(() => o.asi(q)) : o.asi(q); };
    d.createRenderPipeline = (q) => { const r = this.receta(q); return (r && this.apunta(r)?.v) || o.sin(q); };
    if (this.quiere) this.para(this.quiere.id, this.quiere.q);
  }
  private receta(q: GPURenderPipelineDescriptor): Receta | null {
    const v = this.cod.get(q.vertex.module), f = q.fragment ? this.cod.get(q.fragment.module) : undefined, l = q.layout === 'auto' ? undefined : this.pls.get(q.layout); if (v === undefined || f === undefined || l === undefined) return null;
    return [v, f, l, this.n(JSON.stringify([q.vertex.entryPoint ?? null, q.fragment!.entryPoint ?? null, q.vertex.buffers ?? null, q.fragment!.targets, q.primitive ?? null, q.depthStencil ?? null, q.multisample ?? null]))];
  }
  private apunta(r: Receta) { const k = r.join(), h = this.listas.get(k); this.mapa.push(r); this.vistas.add(k); this.cuenta.pedidas++; if (h) this.cuenta.aciertos++; return h; }
  /** Se va a montar este mapa: a pedir lo suyo. Lo que quede por pedir del anterior se deja. */
  para(id: string, q: number) { this.quiere = { id, q }; this.primero = !this.vistas.size; if (!this.d) return; this.mapa = []; Object.assign(this.cuenta, { adelantadas: 0, pedidas: 0, aciertos: 0, de: '' }); void this.pide(id, q, ++this.vez).catch(() => 0); }
  private carpeta = (q: number) => `q${q}${/Firefox/.test(navigator.userAgent) ? 'f' : ''}`; /* three escribe otro código para Firefox */
  private url = (id: string, q: number) => `${import.meta.env.BASE_URL}recetas/${this.carpeta(q)}/${id}`;
  private async pide(id: string, q: number, vez: number) {
    const L: Libro[] = [], mio = await this.aprendido(id, q); if (mio) L.push(mio); if ((!mio || mio.parcial) && VIENEN.has(this.carpeta(q))) { const [b, m] = await Promise.all(['base', id].map(async (f) => { const r = await fetch(this.url(f, q) + '.rec').catch(() => null); return r?.ok && !/html/.test(r.headers.get('content-type') ?? '') ? cose(r) : null; })); if (m) { if (b) L.push({ c: b.c, t: (m.b ?? []).map((i) => b.t[i]!) }); L.push(m); } } this.cuenta.de = mio ? 'aprendido' : L.length ? 'juego' : 'nada';
    let abiertas = 0, libre = () => {}; const c = this.cuenta;
    for (const b of L) { const n = b.c.map((s) => this.n(s)); for (const t of b.t) {
      while (abiertas >= A_LA_VEZ) await new Promise<void>((r) => { libre = r; });
      if (vez !== this.vez) return; if (c.pedidas >= 12 && c.aciertos < c.pedidas * 0.4) return; // recetas de otra versión: no hacer trabajar en balde
      const r = t.map((i) => n[i]!) as Receta, k = r.join(); if (this.vistas.has(k) || this.listas.has(k)) continue;
      const e: { p: Promise<Tuberia>; v?: Tuberia } = { p: this.hace(r) }; this.listas.set(k, e); abiertas++; c.adelantadas++; e.p.then((v) => { e.v = v; }, () => { this.listas.delete(k); }).finally(() => { abiertas--; libre(); });
    } }
  }
  private hace([v, f, l, e]: Receta): Promise<Tuberia> {
    const o = this.crudo, mod = (i: number) => { let m = this.mods.get(i); if (!m) this.mods.set(i, (m = o.mod({ code: this.txt[i]! }))); return m; }; let layout = this.capas.get(l);
    if (!layout) this.capas.set(l, (layout = o.pl({ bindGroupLayouts: (JSON.parse(this.txt[l]!) as GPUBindGroupLayoutEntry[][]).map((entries) => o.bgl({ entries })) })));
    const [ve, fe, buffers, targets, primitive, depthStencil, multisample] = JSON.parse(this.txt[e]!), si = (x: unknown) => x ?? undefined;
    return o.asi({ layout, vertex: { module: mod(v), entryPoint: si(ve) as string, buffers: buffers ?? [] }, fragment: { module: mod(f), entryPoint: si(fe) as string, targets }, primitive: si(primitive) as GPUPrimitiveState, depthStencil: si(depthStencil) as GPUDepthStencilState, multisample: si(multisample) as GPUMultisampleState });
  }
  /** Lo que ha pedido three para este mapa, en un libro. */
  libro(): Libro { const c: string[] = [], de = new Map<number, number>(), i = (n: number) => { let q = de.get(n); if (q === undefined) { de.set(n, (q = c.length)); c.push(this.txt[n]!); } return q; }, ya = new Set<string>(); return { t: this.mapa.filter((r) => !ya.has(r.join()) && ya.add(r.join())).map((r) => r.map(i) as Receta), c }; }
  private async aprendido(id: string, q: number) { try { const r = await (await caches.open(CAJA)).match(this.url(id, q)); return r ? await cose(r) : null; } catch { return null; } }
  /** Mapa cargado: se guarda lo que ha hecho falta para la próxima vez. Si no era el primero de la sesión faltan las que ya estaban: se suma a lo que hubiera o se apunta como parcial. */
  async aprende() {
    const g = this.quiere; if (!g || !this.d) return; const b = this.libro(), todo = this.primero; this.mods.clear(); if (!b.t.length || (this.cuenta.de === 'aprendido' && this.cuenta.aciertos === this.cuenta.pedidas)) return;
    try { if (!todo) { const a = await this.aprendido(g.id, g.q); b.parcial = !a || a.parcial; const ya = new Set(b.t.map((t) => t.map((i) => b.c[i]).join('\0'))); for (const t of a?.t ?? []) if (!ya.has(t.map((i) => a!.c[i]).join('\0'))) b.t.push(t.map((i) => { let k = b.c.indexOf(a!.c[i]!); if (k < 0) k = b.c.push(a!.c[i]!) - 1; return k; }) as Receta); }
      await (await caches.open(CAJA)).put(this.url(g.id, g.q), new Response(new Blob([JSON.stringify(b)]).stream().pipeThrough(new CompressionStream('gzip')))); } catch { /* sin sitio o en privado: da igual */ }
  }
}
export const recetas = new Recetas();
