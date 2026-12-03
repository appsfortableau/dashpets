// Dev-only fake Tableau so the pets run in a normal browser: open http://localhost:8080/?mock
// Settings live in localStorage; the config dialog opens as a popup window.
// window.__mock has helpers to change the data (see bottom of the file).

const SETTINGS_KEY = 'dashpets-mock-settings';
const PAYLOAD_KEY = 'dashpets-mock-payload';

if (import.meta.env.DEV && new URLSearchParams(location.search).has('mock')) {
  install();
}

type Row = { category: string, sub: string, sales: number, target: number };

function install() {
  const categories: Record<string, string[]> = {
    Technology: ['Phones', 'Copiers', 'Machines', 'Accessories'],
    Furniture: ['Chairs', 'Tables', 'Bookcases', 'Furnishings'],
    'Office Supplies': ['Paper', 'Binders', 'Storage', 'Art'],
  };
  let rows: Row[] = Object.entries(categories).flatMap(([category, subs]) => subs.map((sub, i) => {
    const sales = 20000 + ((sub.length * 7919 + i * 104729) % 180000);
    return { category, sub, sales, target: Math.round(sales * (i % 3 === 0 ? 1.15 : 0.9)) };
  }));

  const listeners: Record<string, Function[]> = {};
  const emit = (type: string) => (listeners[type] ?? []).forEach(fn => fn({ type }));
  const on = (type: string, fn: Function) => {
    (listeners[type] ??= []).push(fn);
    return () => { };
  };
  const readSettings = (): Record<string, string> => JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
  // ?mock&settings=<json> starts with those settings without touching localStorage (used by the promo recorder).
  const urlSettings = new URLSearchParams(location.search).get('settings');
  let pending = urlSettings ? { settings: urlSettings } : readSettings();
  window.addEventListener('storage', e => {
    if (e.key === SETTINGS_KEY) {
      pending = readSettings();
      emit('settings-changed');
    }
  });

  const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
  const table = () => ({
    totalRowCount: rows.length,
    columns: ['Category', 'Sub-Category', 'SUM(Sales)', 'SUM(Target)'].map((fieldName, index) => ({ fieldName, index })),
    data: rows.map(r => [
      { value: r.category, formattedValue: r.category },
      { value: r.sub, formattedValue: r.sub },
      { value: r.sales, formattedValue: money(r.sales) },
      { value: r.target, formattedValue: money(r.target) },
    ]),
  });

  const encodings = [
    ['dimension', 'Sub-Category'],
    ['species', 'Category'],
    ['size', 'SUM(Sales)'],
    ['target', 'SUM(Target)'],
  ];

  const worksheet = {
    addEventListener: on,
    getVisualSpecificationAsync: async () => ({
      activeMarksSpecificationIndex: 0,
      marksSpecifications: [{ encodings: encodings.map(([id, name]) => ({ id, field: { name } })) }],
    }),
    getSummaryDataReaderAsync: async () => ({
      pageCount: 1,
      getPageAsync: async () => table(),
      releaseAsync: async () => { },
    }),
    hoverTupleAsync: async () => { },
    selectMarksByValueAsync: async (marks: unknown) => console.log('[mock] select', marks),
    clearSelectedMarksAsync: async () => console.log('[mock] clear selection'),
  };

  const settings = {
    getAll: () => pending,
    get: (k: string) => pending[k],
    set: (k: string, v: string) => { pending = { ...pending, [k]: v }; },
    saveAsync: async () => {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(pending));
      emit('settings-changed');
      return pending;
    },
    addEventListener: on,
  };

  (window as any).tableau = {
    TableauEventType: { SummaryDataChanged: 'summary-data-changed', SettingsChanged: 'settings-changed' },
    SelectionUpdateType: { Replace: 'select-replace' },
    ErrorCodes: { DialogClosedByUser: 'dialog-closed-by-user' },
    extensions: {
      initializeAsync: async () => { },
      initializeDialogAsync: async () => localStorage.getItem(PAYLOAD_KEY) ?? 'null',
      environment: { mode: 'authoring' },
      worksheetContent: { worksheet },
      settings,
      ui: {
        displayDialogAsync: (url: string, payload: string) => {
          localStorage.setItem(PAYLOAD_KEY, payload);
          window.open(url + '?mock', 'dashpets-config', 'width=900,height=600');
          return new Promise(() => { });
        },
        closeDialog: () => window.close(),
      },
    },
  };

  const changed = () => emit('summary-data-changed');
  (window as any).__mock = {
    rows: () => rows,
    // Scale every value, e.g. __mock.grow(1.3) to hatch eggs.
    grow(factor: number) { rows = rows.map(r => ({ ...r, sales: r.sales * factor })); changed(); },
    // Keep only some categories, like a filter: __mock.filter(['Technology'])
    filter(keep: string[]) { rows = rows.filter(r => keep.includes(r.category)); changed(); },
    add(category: string, sub: string, sales = 100000, target = 90000) { rows.push({ category, sub, sales, target }); changed(); },
    // Push one sub-category past its target so its egg hatches: __mock.hatch('Chairs')
    hatch(sub: string) { rows = rows.map(r => r.sub === sub ? { ...r, sales: r.target * 1.05 } : r); changed(); },
    openConfig: () => (window as any).tableau.extensions.ui.displayDialogAsync('./config.html', JSON.stringify({
      speciesField: 'Category', speciesMembers: [...new Set(rows.map(r => r.category))].sort(),
    })),
  };
}
