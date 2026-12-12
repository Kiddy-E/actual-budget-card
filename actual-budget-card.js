/*!
 * Actual Budget Card — Lovelace card for the "actualbudget" Home Assistant integration
 * https://github.com/Kiddy-E/actual-budget-card
 * MIT License
 */
const ABC_VERSION = "0.1.0";

const ABC_COLORS = {
  red: "#f44336", pink: "#e91e63", purple: "#9c27b0", "deep-purple": "#673ab7",
  indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4", cyan: "#00bcd4",
  teal: "#009688", green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39",
  yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800", "deep-orange": "#ff5722",
  brown: "#795548", grey: "#9e9e9e", "blue-grey": "#607d8b",
};

// Default icon / color guesses from the category name (FR + EN). Override with `categories:`.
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
  fr: { budgeted: "Budgétisé", spent: "Dépensé", balance: "Solde", left: "reste", others: "Autres",
        none: "Aucune catégorie trouvée. Choisissez l'appareil Actual Budget dans l'éditeur de la carte." },
  en: { budgeted: "Budgeted", spent: "Spent", balance: "Balance", left: "left", others: "Other",
        none: "No category found. Pick the Actual Budget device in the card editor." },
};

const abcNorm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const abcSlug = (s) => abcNorm(s).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const abcEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const abcColor = (c) => ABC_COLORS[c] || c || ABC_COLORS.blue;

class ActualBudgetCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._sig = "";
  }

  static getConfigElement() { return document.createElement("actual-budget-card-editor"); }
  static getStubConfig() { return { show_totals: true, columns: 2 }; }

  setConfig(config) {
    this._config = {
      columns: 2, show_totals: true, decimals: 2, decimal_separator: ".",
      bar_color_mode: "category", budget_source: "amount", sort: "name",
      hide_empty: false, overspent_color: "red", exclude: [], categories: {}, groups: [],
      ...config,
    };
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
    const cfg = this._config, hass = this._hass, reg = hass.entities || {};
    const exclude = new Set((cfg.exclude || []).map((e) => abcSlug(e.replace(/^sensor\./, ""))));
    const items = [];
    for (const [id, st] of Object.entries(hass.states)) {
      if (!id.startsWith("sensor.")) continue;
      const a = st.attributes || {};
      if (!("current_spent" in a) || !("current_budgeted" in a)) continue; // category budget sensors only
      if (cfg.device_id) { const r = reg[id]; if (!r || r.device_id !== cfg.device_id) continue; }
      const fn = a.friendly_name || id;
      let name = fn.replace(/^[^_\s]*_budget_/i, "");
      if (name === fn && /^sensor\./.test(id)) name = fn;
      const slug = abcSlug(name);
      if (exclude.has(slug) || exclude.has(abcSlug(id.replace(/^sensor\./, "")))) continue;
      const ov = cfg.categories[slug] || cfg.categories[id] || {};
      const n = abcNorm(name);
      const guess = ABC_DEFAULT_STYLES.find(([re]) => re.test(n)) || [null, "mdi:wallet-outline", "blue"];
      const budgeted = parseFloat(a.current_budgeted) || 0;
      const amount = parseFloat(a.current_amount);
      const budget = cfg.budget_source === "budgeted" || isNaN(amount) ? budgeted : amount;
      const spent = Math.abs(parseFloat(a.current_spent) || 0);
      const balance = parseFloat(st.state);
      const bal = isNaN(balance) ? budget - spent : balance;
      if (cfg.hide_empty && !budget && !spent && !bal) continue;
      let pct = budget > 0 ? Math.min(spent / budget, 1) * 100 : spent > 0 ? 100 : 0;
      items.push({
        id, slug, name: ov.name || name, icon: ov.icon || guess[1], color: ov.color || guess[2],
        budgeted, budget, spent, signedSpent: parseFloat(a.current_spent) || 0, balance: bal,
        over: bal < 0, pct, unit: a.unit_of_measurement || "€",
      });
    }
    return items;
  }

  _fmt(n, unit) {
    const c = this._config;
    const s = Number(n).toFixed(c.decimals).replace(".", c.decimal_separator);
    return `${s} ${c.currency || unit || "€"}`;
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
    const sig = JSON.stringify([items.map((i) => [i.id, i.budget, i.spent, i.balance]), cfg, this._hass.language]);
    if (sig === this._sig) return;
    this._sig = sig;

    const unit = items.length ? items[0].unit : "€";
    const tot = items.reduce((t, i) => ({ b: t.b + i.budgeted, s: t.s + i.signedSpent, bal: t.bal + i.balance }), { b: 0, s: 0, bal: 0 });
    const status = (i) => i.over ? 100 : i.pct;
    const barColor = (i) => {
      if (i.over) return abcColor(cfg.overspent_color);
      if (cfg.bar_color_mode === "status") return status(i) >= 100 ? "#f44336" : status(i) >= 80 ? "#ff9800" : "#4caf50";
      return abcColor(i.color);
    };

    const card = (i) => `
      <div class="item" data-entity="${abcEsc(i.id)}" style="--c:${barColor(i)};--ic:${abcColor(i.color)}">
        <div class="bar" style="width:${i.pct.toFixed(1)}%"></div>
        <div class="icon"><ha-icon icon="${abcEsc(i.icon)}"></ha-icon></div>
        <div class="txt">
          <div class="name">${abcEsc(i.name)}</div>
          <div class="sub">${this._fmt(i.spent, i.unit)} / ${this._fmt(i.budget, i.unit)} · ${this._t("left")} ${this._fmt(i.balance, i.unit)}</div>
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
        .grid { display:grid; grid-template-columns: repeat(${Math.max(1, Math.min(6, +cfg.columns || 2))}, minmax(0,1fr)); gap:8px; }
        @media (max-width: 420px) { .grid { grid-template-columns: repeat(${Math.min(2, Math.max(1, +cfg.columns || 2))}, minmax(0,1fr)); } }
        .item { position:relative; overflow:hidden; display:flex; align-items:center; gap:10px; min-height:48px;
                padding:8px 10px; border-radius:var(--ha-card-border-radius, 12px);
                background:var(--card-background-color); border:1px solid var(--divider-color, rgba(127,127,127,.25));
                cursor:pointer; }
        .bar { position:absolute; inset:0 auto 0 0; background:var(--c); opacity:.42; transition:width .4s ease; }
        .icon { position:relative; color:var(--ic); display:flex; --mdc-icon-size:22px; }
        .txt { position:relative; min-width:0; }
        .name { font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .sub { font-size:.82em; color:var(--primary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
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

  _schema() {
    return [
      { name: "title", selector: { text: {} } },
      { name: "device_id", selector: { device: { integration: "actualbudget" } } },
      { type: "grid", name: "", schema: [
        { name: "columns", selector: { number: { min: 1, max: 4, mode: "box" } } },
        { name: "decimals", selector: { number: { min: 0, max: 3, mode: "box" } } },
      ] },
      { type: "grid", name: "", schema: [
        { name: "bar_color_mode", selector: { select: { mode: "dropdown", options: [
          { value: "category", label: "Couleur de la catégorie / Category color" },
          { value: "status", label: "Vert / orange / rouge (statut)" } ] } } },
        { name: "budget_source", selector: { select: { mode: "dropdown", options: [
          { value: "amount", label: "Budget + report / Budget + carry-over" },
          { value: "budgeted", label: "Budget du mois seul / Month budget only" } ] } } },
      ] },
      { name: "sort", selector: { select: { mode: "dropdown", options: [
        { value: "name", label: "Nom / Name" }, { value: "spent", label: "Dépensé / Spent" },
        { value: "balance", label: "Solde / Balance" }, { value: "none", label: "Aucun / None" } ] } } },
      { type: "grid", name: "", schema: [
        { name: "show_totals", selector: { boolean: {} } },
        { name: "hide_empty", selector: { boolean: {} } },
      ] },
      { name: "exclude", selector: { entity: { multiple: true, domain: "sensor", integration: "actualbudget" } } },
    ];
  }

  _label(s) {
    const L = {
      title: "Titre (optionnel)", device_id: "Appareil Actual Budget", columns: "Colonnes", decimals: "Décimales",
      bar_color_mode: "Couleur des barres", budget_source: "Base de la barre", sort: "Tri",
      show_totals: "Afficher les totaux", hide_empty: "Masquer les catégories vides",
      exclude: "Catégories à exclure",
    };
    return L[s.name] || s.name;
  }

  _update() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => {
        const config = { ...ev.detail.value };
        Object.keys(config).forEach((k) => (config[k] === "" || config[k] === undefined) && delete config[k]);
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.data = this._config;
    this._form.schema = this._schema();
    this._form.computeLabel = (s) => this._label(s);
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
