import { G } from './materials.js';

// Luz aproximada para quando o cálculo ainda não foi feito: a mesma em todo o cômodo, repartida pela área das paredes.
// Os fatores foram ajustados pelas médias do apartamento já calculado.
export function luzProvisoria({ zones, lights, skylights, layers, sois }) {
  return zones.map((q) => {
    const [x, h, z] = q.hi.map((v, i) => v - q.lo[i]), area = 2 * (x * z + x * h + z * h), out = new Array(layers * 3).fill(0);
    const sky = skylights.reduce((a, o) => a + (o.zones.includes(q.z) ? (o.zones[0] === q.z ? 1 : 0.04) * (o.a[1] - o.a[0]) * (o.y[1] - o.y[0]) : 0), 0);
    q.slots.forEach((g, s) => {
      let e = 0; const sol = sois.find((s) => s.grupo === g); if (g === G.SKY) e = q.externo ? 0.32 : sky / area * 0.55; else if (sol) e = q.externo ? 0.016 : sol.raio[q.z] >= 0 ? 0.0045 : 0.0001;
      else for (const l of lights) if (l.g === g && l.zones.includes(q.z)) e += (l.zones[0] === q.z ? 1 : 0.02) * l.k * (l.type === 'bulb' ? (l.shade ? 2.6 : 4.2) : l.type === 'disk' ? Math.PI * l.r * l.r * 1.1 : l.w * l.h) / area;
      for (let c = 0; c < 3; c++) out[s * 3 + c] = e;
    }); return out;
  });
}
