import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter";
import { equivalents } from "./equivalents";
import { SECTOR_ICONS, HOURGLASS } from "./icons";
import { buildEstimate, type TaskInput, type Nature, type Stability } from "./engine";
import {
  ISSUER,
  NATURE_LABEL,
  SOLUTION_INFO,
  STABILITY_LABEL,
  USE_CASES,
} from "./content";

let tasks: TaskInput[] = [];
let sector = "";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const eur = (n: number) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const num = (n: number, d = 1) => n.toLocaleString("fr-FR", { maximumFractionDigits: d });
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function hm(hours: number): string {
  const total = Math.round(hours * 60); // round once, so 11.999 h is "12 h", never "11 h 60"
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

function renderCases() {
  $("#case-grid").innerHTML = USE_CASES.map(
    (c) => `
    <button class="case ${c.id === sector ? "active" : ""}" data-case="${c.id}" type="button">
      <span class="icon">${SECTOR_ICONS[c.id] ?? ""}</span>
      <strong>${c.label}</strong>
      <span>${c.pitch}</span>
    </button>`,
  ).join("");
}

const opts = <K extends string>(labels: Record<K, string>, current: K) =>
  (Object.keys(labels) as K[])
    .map((k) => `<option value="${k}" ${k === current ? "selected" : ""}>${labels[k]}</option>`)
    .join("");

function renderTasks() {
  $("#tasks").innerHTML = tasks
    .map(
      (t, i) => `
    <fieldset class="task" data-i="${i}">
      <div class="task-head">
        <input class="name" data-f="name" value="${esc(t.name)}" placeholder="Ex. : relances de factures" aria-label="Nom de la tâche" />
        <button class="remove" data-remove="${i}" type="button" aria-label="Supprimer">×</button>
      </div>
      <div class="grid">
        <label>Fois par semaine<input type="number" min="0" data-f="timesPerWeek" value="${t.timesPerWeek}" /></label>
        <label>Minutes à chaque fois<input type="number" min="0" data-f="minutesEach" value="${t.minutesEach}" /></label>
        <label>Coût horaire chargé (€)<input type="number" min="0" data-f="hourlyCost" value="${t.hourlyCost}" /></label>
        <label>Pertes par mois si oubli/erreur (€)<input type="number" min="0" data-f="errorCostPerMonth" value="${t.errorCostPerMonth}" /></label>
        <label class="wide">Cette tâche, c'est plutôt…<select data-f="nature">${opts(NATURE_LABEL, t.nature)}</select></label>
        <label class="wide">Elle se déroule…<select data-f="stability">${opts(STABILITY_LABEL, t.stability)}</select></label>
      </div>
    </fieldset>`,
    )
    .join("");
}

function renderResult() {
  const box = $("#result");
  const e = buildEstimate(tasks);
  if (!tasks.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const perDay = e.hoursSavedPerWeek / 5;
  const today = new Date();
  const ref = `DIAG-${today.toISOString().slice(0, 10).replace(/-/g, "")}`;

  const lines = e.lines
    .map((l) => {
      const info = SOLUTION_INFO[l.solution];
      return `
      <article class="line">
        <div class="gain">
          <span class="big">${hm(l.hoursSavedPerWeek)}</span>
          <span>gagnées par semaine</span>
        </div>
        <div class="body">
          <h4>${esc(l.name)}</h4>
          <p class="win">✅ ${info.benefit}</p>
          <p><strong>${info.title}.</strong> ${info.what}</p>
          <p class="facts">Aujourd'hui ${hm(l.hoursPerWeek)} par semaine · ${num(l.hoursSavedPerYear, 0)} h rendues par an · ${eur(l.euroGainPerYear)} économisés par an${
            l.errorCostPerMonth ? " (erreurs et oublis compris)" : ""
          } · rentabilisé en ${l.paybackMonths < 1 ? "moins d'un mois" : `${num(l.paybackMonths)} mois`}</p>
        </div>
        <div class="price">${eur(l.setupPrice)}${l.monthlyFee ? `<small>+ ${eur(l.monthlyFee)}/mois</small>` : ""}</div>
      </article>`;
    })
    .join("");

  const skipped = e.skipped.length
    ? `<p class="muted small">Pas recommandé pour l'instant, le gain ne justifie pas l'investissement : ${e.skipped.map((s) => esc(s.name)).join(", ")}. On reste honnêtes.</p>`
    : "";

  box.innerHTML = e.lines.length
    ? `
    <div class="headline">
      <p class="kicker">Votre potentiel</p>
      <h2>Vous pouvez récupérer <mark>${hm(e.hoursSavedPerWeek)} par semaine</mark>, soit ${hm(perDay)} par jour.</h2>
      <div class="kpis">
        <div><span class="big" data-count="${Math.round(e.workDaysSavedPerYear)}">${num(e.workDaysSavedPerYear, 0)}</span><span>journées de travail libérées par an</span></div>
        <div><span class="big" data-count="${Math.round(e.euroGainPerYear)}" data-eur>${eur(e.euroGainPerYear)}</span><span>économisés chaque année</span></div>
        <div><span class="big">${e.paybackMonths < 1 ? "&lt; 1" : num(e.paybackMonths)}</span><span>mois pour rentabiliser</span></div>
      </div>
      <p class="kicker small-kicker">Concrètement, chaque année, c'est…</p>
      <div class="equiv">${equivalents(e.hoursSavedPerYear).filter((q) => q.id !== "days")
        .map((q) => `<div><span class="big" data-count="${q.value}">${q.value}</span><span>${q.label}</span></div>`)
        .join("")}</div>
      <p class="lead">Moins de tâches répétitives, c'est aussi moins de fatigue, moins d'erreurs et une équipe disponible pour ce qui compte : vos clients, vos adhérents, votre développement.</p>
    </div>

    <h3>Les solutions, de la plus rentable à la moins rentable</h3>
    ${lines}
    ${skipped}

    <div class="quote">
      <div class="quote-head">
        <div>
          <strong>${ISSUER.name}</strong><br />${ISSUER.address}<br />SIRET ${ISSUER.siret}<br />${ISSUER.email} · ${ISSUER.phone}
        </div>
        <div class="right">
          <strong>Estimation chiffrée</strong><br />Réf. ${ref}<br />${today.toLocaleDateString("fr-FR")}<br />Valable 30 jours
        </div>
      </div>
      <table>
        <thead><tr><th>Solution</th><th>Gain / an</th><th>Mise en place</th><th>Suivi mensuel</th></tr></thead>
        <tbody>
          ${e.lines
            .map(
              (l) =>
                `<tr><td>${SOLUTION_INFO[l.solution].title}<br /><small>${esc(l.name)}</small></td><td>${num(l.hoursSavedPerYear, 0)} h · ${eur(l.euroGainPerYear)}</td><td>${eur(l.setupPrice)}</td><td>${l.monthlyFee ? eur(l.monthlyFee) : "—"}</td></tr>`,
            )
            .join("")}
        </tbody>
        <tfoot><tr><td>Total</td><td>${num(e.hoursSavedPerYear, 0)} h · ${eur(e.euroGainPerYear)}</td><td>${eur(e.totalSetup)}</td><td>${e.totalMonthly ? eur(e.totalMonthly) : "—"}</td></tr></tfoot>
      </table>
      <p class="small">${ISSUER.vat}. Estimation indicative fondée sur vos réponses : les gains réels dépendent de vos outils et de votre organisation. Le devis définitif est établi après un appel de diagnostic gratuit de 20 minutes.</p>
    </div>

    <div class="cta">
      <a class="btn" href="mailto:${ISSUER.email}?subject=${encodeURIComponent("Diagnostic gain de temps – " + ref)}&body=${encodeURIComponent(
        `Bonjour Tony,\n\nJ'ai fait le diagnostic (réf. ${ref}). Potentiel : ${hm(e.hoursSavedPerWeek)} par semaine, ${eur(e.euroGainPerYear)} par an.\nJe souhaite réserver l'appel gratuit de 20 minutes.\n\n`,
      )}">Réserver par e-mail</a>
      <a class="btn ghost" href="https://wa.me/33768012072?text=${encodeURIComponent(`Bonjour Tony, j'ai fait le diagnostic (réf. ${ref}). Je souhaite un appel.`)}" target="_blank" rel="noopener">Écrire sur WhatsApp</a>
      <button class="btn ghost" id="print" type="button">Télécharger en PDF</button>
    </div>`
    : `<p class="lead">Avec ces chiffres, aucune solution ne serait rentable pour vous. Ajoutez vos tâches les plus longues ou les plus fréquentes pour voir le potentiel.</p>`;
  countUp(box);
}

// Count numbers up from 0 when the result appears or changes.
let lastCounts = "";
function countUp(root: HTMLElement) {
  const els = [...root.querySelectorAll<HTMLElement>("[data-count]")];
  const key = els.map((x) => x.dataset.count).join(",");
  if (key === lastCounts || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  lastCounts = key;
  const start = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / 900);
    const ease = 1 - Math.pow(1 - k, 3);
    for (const x of els) {
      const v = Number(x.dataset.count) * ease;
      x.textContent = x.dataset.eur !== undefined ? eur(v) : num(v, 0);
    }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Hourglass: top = time lost each week, bottom = time won back (scale 20 h).
let flipped = false;
function setHourglass() {
  const panel = document.getElementById("hourglass");
  if (!panel) return;
  const e = buildEstimate(tasks);
  const lost = tasks.reduce((s, t) => s + (t.timesPerWeek * t.minutesEach) / 60, 0);
  const won = e.hoursSavedPerWeek;
  const top = Math.min(1, lost / 20) * 80;
  const bottom = Math.min(1, won / 20) * 80;
  const st = panel.querySelector<SVGRectElement>(".hg-sand-top")!;
  const sb = panel.querySelector<SVGRectElement>(".hg-sand-bottom")!;
  st.setAttribute("y", String(100 - top));
  st.setAttribute("height", String(top));
  sb.setAttribute("y", String(186 - bottom));
  sb.setAttribute("height", String(bottom));
  panel.classList.toggle("flowing", won > 0);
  panel.querySelector("#hg-lost")!.textContent = hm(lost);
  panel.querySelector("#hg-won")!.textContent = hm(won);
  if (won > 0 && !flipped) {
    flipped = true;
    panel.classList.add("turn");
  }
}

function refresh() {
  renderTasks();
  renderResult();
  setHourglass();
}

document.addEventListener("click", (ev) => {
  const el = ev.target as HTMLElement;
  const c = el.closest<HTMLElement>("[data-case]");
  if (c) {
    sector = c.dataset.case!;
    tasks = structuredClone(USE_CASES.find((u) => u.id === sector)!.tasks);
    renderCases();
    refresh();
    $("#diagnostic").scrollIntoView({ behavior: "smooth" });
  }
  const r = el.closest<HTMLElement>("[data-remove]");
  if (r) {
    tasks.splice(Number(r.dataset.remove), 1);
    refresh();
  }
  if (el.id === "add-task") {
    tasks.push({ name: "", timesPerWeek: 5, minutesEach: 15, hourlyCost: 30, nature: "copy", stability: "stable", errorCostPerMonth: 0 });
    refresh();
  }
  if (el.id === "print") window.print();
});

document.addEventListener("input", (ev) => {
  const el = ev.target as HTMLInputElement | HTMLSelectElement;
  const box = el.closest<HTMLElement>(".task");
  const f = el.dataset.f as keyof TaskInput | undefined;
  if (!box || !f) return;
  const t = tasks[Number(box.dataset.i)] as unknown as Record<string, unknown>;
  t[f] = el instanceof HTMLInputElement && el.type === "number" ? Math.max(0, Number(el.value) || 0) : (el.value as Nature | Stability | string);
  renderResult(); // keep focus: do not re-render the inputs
  setHourglass();
});

document.getElementById("hourglass-slot")!.innerHTML = HOURGLASS;
renderCases();
refresh();
