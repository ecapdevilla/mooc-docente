const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM } = require('jsdom');

const source = fs.readFileSync(path.join(__dirname, '../public/diagnosticoPiloto.js'), 'utf8');
const categories = [
  { category: 'Planeación curricular y diseño pedagógico', percent: 80 },
  { category: 'Evaluación del aprendizaje y uso de evidencias', percent: 40 },
  { category: 'Didáctica, razonamiento y gestión del aprendizaje', percent: 70 },
  { category: 'Inclusión, convivencia y protección de derechos', percent: 80 },
  { category: 'Normatividad educativa, ética y gestión escolar', percent: 40 },
];

function load() {
  const dom = new JSDOM('<main id="result"></main>', { url: 'https://example.test/diagnostico-piloto' });
  const context = vm.createContext({ document: dom.window.document });
  // Load the actual script without starting network requests.
  const script = source.replace(/\binitialize\(\);\s*$/, '');
  vm.runInContext(script + '\nthis.merito360 = { buildMerito360Route, renderMerito360Route };', context);
  return { dom, ...context.merito360 };
}

describe('Mérito360 — orientación de estudio', () => {
  test('ordena las cinco categorías sin mutar los resultados originales', () => {
    const { dom, buildMerito360Route } = load();
    const input = JSON.parse(JSON.stringify(categories));
    const route = buildMerito360Route(input);
    expect(Array.from(route, x => x.percent)).toEqual([40, 40, 70, 80, 80]);
    expect(input).toEqual(categories);
    expect(route[0].href).toBe('/#/leccion/mod1/4');
    expect(route[1].href).toBe('/#/curso/mod2');
    dom.window.close();
  });

  test('clasifica los límites 0, 59, 60, 79, 80 y 100 sin presentar aprobación oficial', () => {
    const { dom, buildMerito360Route } = load();
    const route = buildMerito360Route([0, 59, 60, 79, 80, 100].map(percent => ({ category: 'Evaluación', percent })));
    expect(Array.from(route, x => x.priority)).toEqual([
      'Refuerzo prioritario', 'Refuerzo prioritario', 'Consolidación',
      'Consolidación', 'Mantenimiento', 'Mantenimiento',
    ]);
    dom.window.close();
  });

  test('categoría desconocida conserva una recomendación genérica y ningún enlace inventado', () => {
    const { dom, buildMerito360Route } = load();
    const [item] = buildMerito360Route([{ category: 'Otra categoría', percent: 0 }]);
    expect(item.href).toBeNull();
    expect(item.course).toBeNull();
    expect(item.activity).toMatch(/retroalimentación/);
    dom.window.close();
  });

  test('renderiza recomendaciones y enlaces seguros en otra pestaña, sin borrar resultados', () => {
    const { dom, renderMerito360Route } = load();
    const result = dom.window.document.getElementById('result');
    result.textContent = 'Resultado existente';
    renderMerito360Route(result, categories);
    expect(result.textContent).toContain('Resultado existente');
    expect(result.querySelectorAll('.merito360-step')).toHaveLength(5);
    expect(result.querySelector('.merito360-route').getAttribute('aria-labelledby')).toBe('merito360-title');
    expect(result.textContent).toContain('no umbrales oficiales');
    for (const link of result.querySelectorAll('.merito360-link')) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener noreferrer');
      expect(link.getAttribute('href')).toMatch(/^\/#\/(curso|leccion)\/mod[12](\/4)?$/);
    }
    dom.window.close();
  });
});
