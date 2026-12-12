/*!
 * Actual Budget Card — Lovelace card for the "actualbudget" Home Assistant integration
 * https://github.com/Kiddy-E/actual-budget-card
 * MIT License
 */
const ABC_VERSION = "0.2.0";

const ABC_COLORS = {
  red: "#f44336", pink: "#e91e63", purple: "#9c27b0", "deep-purple": "#673ab7",
  indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4", cyan: "#00bcd4",
  teal: "#009688", green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39",
  yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800", "deep-orange": "#ff5722",
  brown: "#795548", "light-grey": "#bdbdbd", grey: "#9e9e9e", "dark-grey": "#616161",
  "blue-grey": "#607d8b", black: "#212121", white: "#fafafa", disabled: "#9e9e9e",
  primary: "var(--primary-color)", accent: "var(--accent-color)",
};

// Default icon / color guesses from the category name (FR + EN). Override per category.
const ABC_DEFAULT_STYLES = [
  [/course|grocer|supermarch|alimentation|food/, "mdi:cart", "purple"],
  [/reception|invit|party|fete/, "mdi:party-popper", "pink"],
  [/essence|carburant|fuel|gas|petrol/, "mdi:gas-station", "blue"],
  [/achat|shopping|divers|misc/, "mdi:cash-fast", "teal"],
  [/animaux|animal|pet|chat|chien/, "mdi:paw", "brown"],
  [/restaurant|resto|dining|cafe/, "mdi:silverware-fork-knife", "orange"],
  [/parking|stationnement/, "mdi:parking", "blue-grey"],
  [/transport|bus|train|metro|navigo/, "mdi:bus", "indigo"],
  [/loisir|leisure|entertain|jeu|sport/, "mdi:gamepad-variant", "deep-orange"],
  [/cadeau|gift/, "mdi:gift", "red"],
  [/loyer|rent|mortgage|credit immo/, "mdi:home", "brown"],
  [/internet|telephone|phone|mobile|forfait/, "mdi:router-wireless", "cyan"],
  [/electric|energie|energy|edf/, "mdi:flash", "amber"],
  [/assurance|insurance|mutuelle/, "mdi:shield-car", "blue-grey"],
  [/\b(ia|ai)\b|intelligence/, "mdi:brain", "deep-purple"],
  [/sante|health|pharma|medec|docteur|dentiste/, "mdi:medication", "light-green"],
  [/vetement|cloth|habit/, "mdi:tshirt-crew", "pink"],
  [/vacance|voyage|travel|holiday/, "mdi:airplane", "light-blue"],
  [/abonnement|subscription|streaming/, "mdi:repeat", "indigo"],
  [/\beau\b|water/, "mdi:water", "blue"],
  [/enfant|bebe|kid|child|baby/, "mdi:baby-face-outline", "pink"],
  [/epargne|saving/, "mdi:piggy-bank", "green"],
];

const ABC_I18N = {
  fr: { budgeted: "Budgétisé", spent: "Dépensé", balance: "Solde", others: "Autres",
        left: "reste", alloc: "alloué", avail: "dispo",
        spent_l: "Dépensé", alloc_l: "Alloué", avail_l: "Disponible", left_l: "Restant",
        none: "Aucune catégorie trouvée. Vérifiez l'instance choisie dans l'éditeur de la carte." },
  en: { budgeted: "Budgeted", spent: "Spent", balance: "Balance", others: "Other",
        left: "left", alloc: "budgeted", avail: "avail.",
        spent_l: "Spent", alloc_l: "Budgeted", avail_l: "Available", left_l: "Left",
        none: "No category found. Check the instance selected in the card editor." },
};

const ABC_DEFAULTS = {
  columns: 2, show_totals: true, show_icon: true, decimals: 2, decimal_separator: ".",
  item_height: 48, display: ["spent", "budgeted", "left"], show_labels: false,
  bar_direction: "fill", bar_color_mode: "category", budget_source: "available",
  sort: "name", hide_empty: false, overspent_color: "red",
};

const abcNorm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const abcSlug = (s) => abcNorm(s).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const abcEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const abcColor = (c) => ABC_COLORS[c] || c || ABC_COLORS.blue;
const abcNum = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };

function abcGuess(name) {
  const n = abcNorm(name);
  const g = ABC_DEFAULT_STYLES.find(([re]) => re.test(n));
  return { icon: g ? g[1] : "mdi:wallet-outline", color: g ? g[2] : "blue" };
}

/** All category-budget sensors of every Actual instance (optionally filtered by instance prefix). */
function abcDiscover(hass, instance) {
  const out = [];
  for (const [id, st] of Object.entries(hass.states || {})) {
    if (!id.startsWith("sensor.")) continue;
    const a = st.attributes || {};
    if (!("current_spent" in a) || !("current_budgeted" in a)) continue;
    const fn = a.friendly_name || id;
    const m = fn.match(/^(.*?)_budget_(.*)$/i);
    const prefix = m ? m[1] : "";
    const name = m ? m[2] : fn;
    if (instance && instance !== "all" && prefix !== instance) continue;
    out.push({ id, st, a, prefix, name, slug: abcSlug(name) });
  }
  return out;
}

class ActualBudgetCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sig = "";
  }

  static getConfigElement() { return document.createElement("actual-budget-card-editor"); }
  static getStubConfig(hass) {
    const first = hass ? abcDiscover(hass)[0] : null;
    return first ? { instance: first.prefix } : {};
  }

  setConfig(config) {
    this._config = { ...ABC_DEFAULTS, exclude: [], categories: {}, groups: [], ...config };
    if (this._config.budget_source === "amount") this._config.budget_source = "available"; // v0.1 name
    this._sig = "";
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._render();
  }

  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  _t(k) {
    const lang = ((this._hass && (this._hass.language || (this._hass.locale && this._hass.locale.language))) || "en").slice(0, 2);
    return (ABC_I18N[lang] || ABC_I18N.en)[k];
  }

  _items() {
    const cfg = this._config;
    const exclude = new Set((cfg.exclude || []).map((e) => abcSlug(String(e).replace(/^sensor\./, ""))));
    const items = [];
    for (const d of abcDiscover(this._hass, cfg.instance)) {
      if (exclude.has(d.slug) || exclude.has(abcSlug(d.id.replace(/^sensor\./, "")))) continue;
      const ov = (cfg.categories || {})[d.slug] || (cfg.categories || {})[d.id] || {};
      const guess = abcGuess(d.name);
      const budgeted = abcNum(d.a.current_budgeted);
      const spent = Math.abs(abcNum(d.a.current_spent));
      const rawBal = parseFloat(d.st.state);
      const balance = isNaN(rawBal) ? budgeted - spent : rawBal;
      const available = spent + balance; // allocated this month + carry-over
      const base = cfg.budget_source === "budgeted" ? budgeted : available;
      if (cfg.hide_empty && !budgeted && !spent && !balance) continue;
      const pct = base > 0 ? Math.min(spent / base, 1) * 100 : spent > 0 ? 100 : 0;
      const left = base > 0 ? Math.max(0, (base - spent) / base) * 100 : 0;
      items.push({
        id: d.id, slug: d.slug, name: ov.name || d.name, icon: ov.icon || guess.icon, color: ov.color || guess.color,
        budgeted, available, spent, signedSpent: abcNum(d.a.current_spent), balance,
        over: balance < 0, pct, leftPct: left, unit: d.a.unit_of_measurement || "€",
      });
    }
    return items;
  }

  _fmt(n, unit) {
    const c = this._config;
    const s = Number(n).toFixed(c.decimals).replace(".", c.decimal_separator);
    return `${s} ${c.currency || unit || "€"}`;
  }

  _sub(i) {
    const c = this._config, f = (n) => this._fmt(n, i.unit), t = (k) => this._t(k);
    const d = new Set(c.display && c.display.length ? c.display : ABC_DEFAULTS.display);
    const lab = !!c.show_labels, p = [];
    if (!lab && d.has("spent") && d.has("budgeted")) p.push(`${f(i.spent)} / ${f(i.budgeted)}`);
    else {
      if (d.has("spent")) p.push(lab ? `${t("spent_l")} ${f(i.spent)}` : f(i.spent));
      if (d.has("budgeted")) p.push(`${lab ? t("alloc_l") : t("alloc")} ${f(i.budgeted)}`);
    }
    if (d.has("available")) p.push(`${lab ? t("avail_l") : t("avail")} ${f(i.available)}`);
    if (d.has("left")) p.push(`${lab ? t("left_l") : t("left")} ${f(i.balance)}`);
    if (d.has("percent")) p.push(`${Math.round(i.pct)} %`);
    return p.join(" · ");
  }

  _group(items) {
    const cfg = this._config;
    const sortFn = {
      name: (a, b) => a.name.localeCompare(b.name),
      spent: (a, b) => b.spent - a.spent,
      balance: (a, b) => a.balance - b.balance,
      none: () => 0,
    }[cfg.sort] || (() => 0);
    if (!cfg.groups || !cfg.groups.length) return [{ title: "", items: items.sort(sortFn) }];
    const used = new Set(), out = [];
    for (const g of cfg.groups) {
      const list = [];
      for (const key of g.categories || []) {
        const k = abcSlug(String(key).replace(/^sensor\./, ""));
        const it = items.find((i) => i.slug === k || abcSlug(i.id.replace(/^sensor\./, "")) === k);
        if (it && !used.has(it.id)) { used.add(it.id); list.push(it); }
      }
      if (list.length) out.push({ title: g.name || "", items: list });
    }
    const rest = items.filter((i) => !used.has(i.id)).sort(sortFn);
    if (rest.length) out.push({ title: this._t("others"), items: rest });
    return out;
  }

  _render() {
    if (!this._hass || !this._config) return;
    const items = this._items();
    const cfg = this._config;
    const sig = JSON.stringify([items.map((i) => [i.id, i.budgeted, i.spent, i.balance]), cfg, this._hass.language]);
    if (sig === this._sig) return;
    this._sig = sig;

    const unit = items.length ? items[0].unit : "€";
    const tot = items.reduce((t, i) => ({ b: t.b + i.budgeted, s: t.s + i.signedSpent, bal: t.bal + i.balance }), { b: 0, s: 0, bal: 0 });
    const barColor = (i) => {
      if (i.over) return abcColor(cfg.overspent_color);
      if (cfg.bar_color_mode === "status") return i.pct >= 100 ? "#f44336" : i.pct >= 80 ? "#ff9800" : "#4caf50";
      return abcColor(i.color);
    };
    const drain = cfg.bar_direction === "drain";
    const h = Math.max(24, Math.min(200, +cfg.item_height || 48));

    const card = (i) => `
      <div class="item${i.over ? " over" : ""}" data-entity="${abcEsc(i.id)}" style="--c:${barColor(i)};--ic:${abcColor(i.color)}">
        <div class="bar" style="width:${(drain ? i.leftPct : i.pct).toFixed(1)}%"></div>
        ${cfg.show_icon ? `<div class="icon"><ha-icon icon="${abcEsc(i.icon)}"></ha-icon></div>` : ""}
        <div class="txt">
          <div class="name">${abcEsc(i.name)}</div>
          <div class="sub">${abcEsc(this._sub(i))}</div>
        </div>
      </div>`;

    const groups = this._group(items);
    const body = items.length
      ? groups.map((g) => `${g.title ? `<div class="gt">${abcEsc(g.title)}</div>` : ""}<div class="grid">${g.items.map(card).join("")}</div>`).join("")
      : `<div class="empty">${abcEsc(this._t("none"))}</div>`;

    const totals = cfg.show_totals && items.length ? `
      <div class="totals">
        <div class="chip"><span>${this._t("budgeted")}</span><b>${this._fmt(tot.b, unit)}</b></div>
        <div class="chip"><span>${this._t("spent")}</span><b>${this._fmt(tot.s, unit)}</b></div>
        <div class="chip ${tot.bal < 0 ? "neg" : "pos"}"><span>${this._t("balance")}</span><b>${this._fmt(tot.bal, unit)}</b></div>
      </div>` : "";

    const cols = Math.max(1, Math.min(6, +cfg.columns || 2));
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; }
        ha-card { padding: 12px 12px 14px; }
        .title { font-size: 1.25em; font-weight: 500; padding: 4px 4px 10px; }
        .totals { display:flex; gap:8px; flex-wrap:wrap; justify-content:center; padding-bottom:10px; }
        .chip { display:flex; flex-direction:column; align-items:center; min-width:96px; padding:6px 14px;
                border-radius:14px; background:var(--secondary-background-color, rgba(127,127,127,.12)); }
        .chip span { font-size:.75em; color:var(--secondary-text-color); }
        .chip b { font-size:1.05em; }
        .chip.neg b { color: var(--error-color, #f44336); }
        .chip.pos b { color: var(--success-color, #4caf50); }
        .gt { font-size:1.05em; font-weight:500; padding: 12px 4px 6px; }
        .grid { display:grid; grid-template-columns: repeat(${cols}, minmax(0,1fr)); gap:8px; }
        @media (max-width: 420px) { .grid { grid-template-columns: repeat(${Math.min(2, cols)}, minmax(0,1fr)); } }
        .item { position:relative; overflow:hidden; display:flex; align-items:center; gap:10px; min-height:${h}px; box-sizing:border-box;
                padding:6px 10px; border-radius:var(--ha-card-border-radius, 12px);
                background:var(--card-background-color); border:1px solid var(--divider-color, rgba(127,127,127,.25));
                cursor:pointer; }
        .bar { position:absolute; inset:0 auto 0 0; background:var(--c); opacity:.42; transition:width .4s ease; }
        .icon { position:relative; color:var(--ic); display:flex; --mdc-icon-size:22px; }
        .txt { position:relative; min-width:0; }
        .name { font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .sub { font-size:.82em; color:var(--primary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .item.over .sub { color: var(--error-color, #f44336); font-weight:500; }
        .empty { padding:16px; text-align:center; color:var(--secondary-text-color); }
      </style>
      <ha-card>
        ${cfg.title ? `<div class="title">${abcEsc(cfg.title)}</div>` : ""}
        ${totals}${body}
      </ha-card>`;

    this.shadowRoot.querySelectorAll(".item").forEach((el) =>
      el.addEventListener("click", () =>
        this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: el.dataset.entity } }))));
  }
}

/* ---------------- Visual editor ---------------- */
class ActualBudgetCardEditor extends HTMLElement {
  setConfig(config) { this._config = config; this._update(); }
  set hass(hass) { this._hass = hass; this._update(); }

  _emit(config) {
    const clean = { ...config };
    Object.keys(clean).forEach((k) => {
      const v = clean[k];
      if (v === "" || v === undefined || v === null) delete clean[k];
      else if (k in ABC_DEFAULTS && JSON.stringify(v) === JSON.stringify(ABC_DEFAULTS[k])) delete clean[k];
      else if (k === "instance" && v === "all") delete clean[k];
      else if (k === "categories" && !Object.keys(v).length) delete clean[k];
    });
    this._config = clean;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: clean }, bubbles: true, composed: true }));
  }

  _instanceOptions() {
    const counts = {};
    for (const d of abcDiscover(this._hass)) counts[d.prefix] = (counts[d.prefix] || 0) + 1;
    const opts = Object.entries(counts).map(([p, n]) => ({ value: p, label: `${p || "(sans préfixe)"} — ${n} catégories` }));
    return [{ value: "all", label: "Toutes les instances / All instances" }, ...opts];
  }

  _schema() {
    const sel = (name, options, extra = {}) => ({ name, selector: { select: { mode: "dropdown", options, ...extra } } });
    return [
      { name: "title", selector: { text: {} } },
      sel("instance", this._instanceOptions()),
      { type: "grid", name: "", schema: [
        { name: "columns", selector: { number: { min: 1, max: 4, mode: "box" } } },
        { name: "decimals", selector: { number: { min: 0, max: 3, mode: "box" } } },
      ] },
      { name: "item_height", selector: { number: { min: 32, max: 120, step: 2, mode: "slider", unit_of_measurement: "px" } } },
      { name: "display", selector: { select: { multiple: true, mode: "list", options: [
        { value: "spent", label: "Dépensé / Spent" },
        { value: "budgeted", label: "Budget alloué du mois / Month budget" },
        { value: "available", label: "Disponible (alloué + report) / Available" },
        { value: "left", label: "Restant / Left" },
        { value: "percent", label: "Pourcentage / Percent" } ] } } },
      { name: "show_labels", selector: { boolean: {} } },
      { type: "grid", name: "", schema: [
        sel("bar_direction", [
          { value: "fill", label: "Se remplit (dépensé) / Fills up" },
          { value: "drain", label: "Se vide (restant) / Drains" } ]),
        sel("bar_color_mode", [
          { value: "category", label: "Couleur de la catégorie / Category color" },
          { value: "status", label: "Vert / orange / rouge (statut)" } ]),
      ] },
      sel("budget_source", [
        { value: "available", label: "Budget disponible (alloué + report) / Available" },
        { value: "budgeted", label: "Budget alloué du mois seul / Month budget only" } ]),
      sel("sort", [
        { value: "name", label: "Nom / Name" }, { value: "spent", label: "Dépensé / Spent" },
        { value: "balance", label: "Solde / Balance" }, { value: "none", label: "Aucun / None" } ]),
      { type: "grid", name: "", schema: [
        { name: "show_totals", selector: { boolean: {} } },
        { name: "show_icon", selector: { boolean: {} } },
        { name: "hide_empty", selector: { boolean: {} } },
      ] },
      { name: "exclude", selector: { entity: { multiple: true, domain: "sensor", integration: "actualbudget" } } },
    ];
  }

  _label(s) {
    const L = {
      title: "Titre (optionnel)", instance: "Instance Actual Budget", columns: "Colonnes", decimals: "Décimales",
      item_height: "Hauteur des catégories", display: "Informations affichées", show_labels: "Afficher les libellés (Dépensé, Restant…)",
      bar_direction: "Sens de la barre", bar_color_mode: "Couleur des barres", budget_source: "La barre se calcule sur",
      sort: "Tri", show_totals: "Totaux", show_icon: "Icônes", hide_empty: "Masquer les vides",
      exclude: "Catégories à exclure",
    };
    return L[s.name] || s.name;
  }

  _helper(s) {
    if (s.name === "budget_source")
      return "Disponible = budget du mois + report des mois précédents (le vrai montant utilisable). Alloué = budget du mois seul.";
    if (s.name === "bar_direction") return "Se remplit : la barre grandit avec les dépenses. Se vide : elle diminue avec ce qu'il reste.";
    return undefined;
  }

  _catSig(items) {
    return JSON.stringify([items.map((i) => i.slug), this._config.categories || {}]);
  }

  _renderCategories() {
    const cfg = this._config;
    const items = abcDiscover(this._hass, cfg.instance).sort((a, b) => a.name.localeCompare(b.name));
    const sig = this._catSig(items);
    if (sig === this._catsig) return;
    this._catsig = sig;
    this._cats.innerHTML = "";
    for (const it of items) {
      const guess = abcGuess(it.name);
      const ov = (cfg.categories || {})[it.slug] || {};
      const row = document.createElement("div");
      row.style.cssText = "margin:10px 0 2px;";
      const label = document.createElement("div");
      label.textContent = it.name;
      label.style.cssText = "font-weight:500;padding:2px 4px;";
      const form = document.createElement("ha-form");
      form.hass = this._hass;
      form.data = { name: ov.name || it.name, color: ov.color || guess.color, icon: ov.icon || guess.icon };
      form.schema = [
        { name: "name", selector: { text: {} } },
        { type: "grid", name: "", schema: [
          { name: "color", selector: { ui_color: {} } },
          { name: "icon", selector: { icon: {} } },
        ] },
      ];
      form.computeLabel = (s) => ({ name: "Nom affiché", color: "Couleur", icon: "Icône" }[s.name] || s.name);
      form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = ev.detail.value || {};
        const o = {};
        if (v.name && v.name !== it.name) o.name = v.name;
        if (v.color && v.color !== guess.color) o.color = v.color;
        if (v.icon && v.icon !== guess.icon) o.icon = v.icon;
        const cats = { ...(this._config.categories || {}) };
        if (Object.keys(o).length) cats[it.slug] = o; else delete cats[it.slug];
        this._emit({ ...this._config, categories: cats });
        this._catsig = this._catSig(items); // keep the rows as they are (avoids losing focus while typing)
      });
      const reset = document.createElement("button");
      reset.textContent = "↺ Réinitialiser cette catégorie";
      reset.style.cssText = "background:none;border:none;color:var(--primary-color);cursor:pointer;font:inherit;font-size:.85em;padding:0 4px 4px;";
      reset.addEventListener("click", () => {
        const cats = { ...(this._config.categories || {}) };
        delete cats[it.slug];
        this._catsig = null;
        this._emit({ ...this._config, categories: cats });
        this._renderCategories();
      });
      row.append(label, form, reset);
      this._cats.appendChild(row);
    }
  }

  _update() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        this._emit({ ...this._config, ...ev.detail.value });
      });
      const det = document.createElement("details");
      det.style.cssText = "margin-top:16px;border-top:1px solid var(--divider-color);padding-top:8px;";
      const sum = document.createElement("summary");
      sum.textContent = "Catégories : nom, couleur, icône";
      sum.style.cssText = "cursor:pointer;font-weight:500;padding:8px 4px;";
      this._cats = document.createElement("div");
      det.append(sum, this._cats);
      this.append(this._form, det);
    }
    this._form.hass = this._hass;
    this._form.data = { ...ABC_DEFAULTS, instance: "all", ...this._config };
    this._form.schema = this._schema();
    this._form.computeLabel = (s) => this._label(s);
    this._form.computeHelper = (s) => this._helper(s);
    this._renderCategories();
  }
}

if (!customElements.get("actual-budget-card")) customElements.define("actual-budget-card", ActualBudgetCard);
if (!customElements.get("actual-budget-card-editor")) customElements.define("actual-budget-card-editor", ActualBudgetCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "actual-budget-card",
  name: "Actual Budget Card",
  description: "Budgets Actual Budget : catégories avec barres de progression, totaux et groupes. / Category budgets with progress bars and totals.",
  preview: true,
  documentationURL: "https://github.com/Kiddy-E/actual-budget-card",
});

console.info(`%c ACTUAL-BUDGET-CARD %c v${ABC_VERSION} `, "color:white;background:#2e7d32;font-weight:700", "color:#2e7d32;background:white;font-weight:700");
