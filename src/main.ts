import "@fontsource-variable/fraunces";
import "@fontsource-variable/inter";
import { analyseTask, buildEstimate, type Estimate } from "./engine";
import { equivalents } from "./equivalents";
import { locateQuote, MAX_TEXT, MIN_TEXT, type Draft, type Per } from "./extract";
import { DEFAULT_HOURLY_COST, isPriced, mergeCards, shouldAnalyze, toTaskInput, type Card } from "./listen";
import { DAY_START, DEFAULT_LEAVE, formatTime, parseTime, twoMondays, type TwoMondays } from "./mondays";
import { MIC, MOON, SECTOR_ICONS, SUNSET } from "./icons";
import { ISSUER, NATURE_LABEL, SOLUTION_INFO, STABILITY_LABEL, USE_CASES } from "./content";
import { createDictation, speechSupported } from "./speech";

// ---------- State
let cards: Card[] = [];
let dismissed: Draft[] = [];
let lastAnalyzed = "";
let leaveNow = DEFAULT_LEAVE;
let inflight: AbortController | null = null;
let debounce: number | undefined;
// Example playback: the story types itself, each card appears once its sentence is typed.
let typing: number | undefined;
let pending: Card[] = [];
let example: { label: string; arrived: boolean; fallback: boolean } | null = null;
let mondaysShown = false;
const shown = new Set<string>(); // cards already animated in
let seq = 0;
const newId = () => `t${++seq}`;

// ---------- Helpers
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const eur = (n: number) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const num = (n: number, d = 1) => n.toLocaleString("fr-FR", { maximumFractionDigits: d });
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function hm(hours: number): string {
  const total = Math.round(hours * 60); // round once, so 11.999 h is "12 h", never "11 h 60"
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

const story = $<HTMLTextAreaElement>("#story");
const highlights = $("#story-hl");
const cardsEl = $("#cards");
const statusEl = $("#status");
const mic = $<HTMLButtonElement>("#mic");

const DEFAULT_STATUS = "Vos tâches apparaîtront ici, au fil de votre récit.";
const PER_LABEL: Record<Per, string> = { day: "jour travaillé", week: "semaine", month: "mois", year: "an" };
const PER_TEXT: Record<Per, string> = { day: "par jour", week: "par semaine", month: "par mois", year: "par an" };

function setStatus(text: string, busy = false) {
  statusEl.textContent = text;
  document.body.classList.toggle("busy", busy);
}

// ---------- The story box: auto height, highlighted phrases behind the text
function fitStory() {
  story.style.height = "auto";
  story.style.height = `${story.scrollHeight}px`;
}

function renderHighlights() {
  const text = story.value;
  const ranges = cards
    .map((c) => ({ id: c.id, r: c.quote ? locateQuote(text, c.quote) : null }))
    .filter((x): x is { id: string; r: [number, number] } => x.r !== null)
    .sort((a, b) => a.r[0] - b.r[0]);
  let html = "";
  let at = 0;
  for (const { id, r } of ranges) {
    if (r[0] < at) continue; // overlapping quotes: keep the first
    html += `${esc(text.slice(at, r[0]))}<mark data-id="${id}">${esc(text.slice(r[0], r[1]))}</mark>`;
    at = r[1];
  }
  // The zero-width space keeps a trailing line break as tall as in the textarea.
  highlights.innerHTML = `${html}${esc(text.slice(at))}&#8203;`;
  $("#count").textContent = `${text.length} / ${MAX_TEXT}`;
}

function hot(id?: string) {
  highlights.querySelectorAll<HTMLElement>("mark").forEach((m) => m.classList.toggle("hot", m.dataset.id === id));
}

// ---------- Task cards
const opts = <K extends string>(labels: Record<K, string>, current: K) =>
  (Object.keys(labels) as K[])
    .map((k) => `<option value="${k}" ${k === current ? "selected" : ""}>${labels[k]}</option>`)
    .join("");

function metaHtml(c: Card): string {
  const r = analyseTask(toTaskInput(c));
  const people = c.people > 1 ? ` · ${c.people} personnes` : "";
  return `<strong>${hm(r.hoursPerWeek)}</strong> par semaine · ${num(c.count, 2)} fois ${PER_TEXT[c.per]}, ${c.minutesEach} min${people}<span class="sol">${SOLUTION_INFO[r.solution].short}</span>`;
}

function cardHtml(c: Card, open: boolean): string {
  const enter = !shown.has(c.id);
  const guess = !isPriced(c);
  shown.add(c.id);
  return `
  <article class="tcard${enter ? " enter" : ""}${guess ? " guess" : ""}" data-id="${c.id}">
    <div class="thead">
      <input class="tname" data-f="name" value="${esc(c.name)}" placeholder="Nom de la tâche" aria-label="Nom de la tâche" />
      <button class="x" data-remove="${c.id}" type="button" aria-label="Retirer cette tâche">×</button>
    </div>
    <p class="tmeta" data-meta>${metaHtml(c)}</p>
    ${c.quote ? `<p class="tquote">« ${esc(c.quote)} »</p>` : ""}
    ${
      guess
        ? `<p class="tguess"><strong>À préciser.</strong> Votre récit ne donne pas ces chiffres : je ne les compte qu'une fois ajustés ou confirmés. <button class="confirm" type="button" data-confirm="${c.id}">C'est à peu près ça</button></p>`
        : ""
    }
    <details class="tedit"${open ? " open" : ""}>
      <summary>Ajuster</summary>
      <div class="grid">
        <label>Combien de fois<input type="number" min="0" step="any" data-f="count" value="${c.count}" /></label>
        <label>Par<select data-f="per">${opts(PER_LABEL, c.per)}</select></label>
        <label>Minutes chaque fois<input type="number" min="1" data-f="minutesEach" value="${c.minutesEach}" /></label>
        <label>Personnes<input type="number" min="1" data-f="people" value="${c.people}" /></label>
        <label>Coût horaire chargé (€)<input type="number" min="0" data-f="hourlyCost" value="${c.hourlyCost}" /></label>
        <label>Pertes par mois si oubli (€)<input type="number" min="0" data-f="errorCostPerMonth" value="${c.errorCostPerMonth}" /></label>
        <label class="wide">Cette tâche, c'est plutôt…<select data-f="nature">${opts(NATURE_LABEL, c.nature)}</select></label>
        <label class="wide">Elle se déroule…<select data-f="stability">${opts(STABILITY_LABEL, c.stability)}</select></label>
      </div>
    </details>
  </article>`;
}

/** Re-renders the cards, keeping open panels and the field being edited. */
function renderCards() {
  const open = new Set(
    [...cardsEl.querySelectorAll("details[open]")].map((d) => d.closest<HTMLElement>("[data-id]")!.dataset.id),
  );
  const active = document.activeElement as HTMLInputElement | null;
  const focus =
    active && cardsEl.contains(active)
      ? { id: active.closest<HTMLElement>("[data-id]")?.dataset.id, f: active.dataset.f, at: active.selectionStart }
      : null;
  cardsEl.innerHTML = cards.map((c) => cardHtml(c, open.has(c.id))).join("");
  if (focus?.f) {
    const el = cardsEl.querySelector<HTMLInputElement>(`[data-id="${focus.id}"] [data-f="${focus.f}"]`);
    el?.focus();
    if (el?.type === "text" && focus.at != null) el.setSelectionRange(focus.at, focus.at);
  }
  renderHighlights();
  renderTotals();
}

function renderTotals() {
  const priced = cards.filter(isPriced);
  const pending = cards.length - priced.length;
  const lost = priced.reduce((s, c) => s + analyseTask(toTaskInput(c)).hoursPerWeek, 0);
  const lostEl = $("#lost");
  lostEl.hidden = !cards.length;
  const later = pending ? `<span class="pending">${pending} tâche${pending > 1 ? "s" : ""} à préciser</span>` : "";
  lostEl.innerHTML = priced.length ? `≈ <strong>${hm(lost)}</strong> par semaine sur ces tâches${later ? ` · ${later}` : ""}` : later;
  $("#to-result").hidden = !cards.length;
  const found = $("#found"); // small screens: the cards sit below the story box
  found.hidden = !cards.length;
  found.textContent = `${cards.length} tâche${cards.length > 1 ? "s" : ""} repérée${cards.length > 1 ? "s" : ""} ↓`;
  renderResult();
}

function addManual() {
  const c: Card = {
    id: newId(), name: "", quote: "", count: 5, per: "week", people: 1, minutesEach: 15,
    nature: "copy", stability: "stable", guessed: false,
    hourlyCost: DEFAULT_HOURLY_COST, errorCostPerMonth: 0, manual: true,
  };
  cards = [...cards, c];
  renderCards();
  const el = cardsEl.querySelector<HTMLElement>(`[data-id="${c.id}"]`)!;
  el.querySelector("details")!.open = true;
  el.querySelector<HTMLInputElement>(".tname")!.focus();
}

// ---------- Asking the AI
async function fetchTasks(text: string, signal: AbortSignal): Promise<Draft[]> {
  const r = await fetch("/api/extract", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
  const data = (await r.json().catch(() => ({}))) as { tasks?: Draft[]; error?: string };
  if (!r.ok || !Array.isArray(data.tasks)) throw new Error(data.error ?? String(r.status));
  return data.tasks;
}

const foundStatus = (n: number, pending = 0) =>
  n
    ? `${n} tâche${n > 1 ? "s" : ""} repérée${n > 1 ? "s" : ""}${
        pending ? `, dont ${pending} à préciser : combien de fois, combien de temps` : ""
      }. Continuez votre récit, ou ajustez les chiffres.`
    : "Je n'ai pas encore repéré de tâche répétitive. Dites-moi ce qui revient souvent, combien de fois et combien de temps.";

async function analyse() {
  const text = story.value;
  if (text.trim().length < MIN_TEXT) {
    setStatus("Racontez-m'en un peu plus : deux ou trois phrases suffisent.");
    return;
  }
  clearTimeout(debounce);
  lastAnalyzed = text.trim();
  inflight?.abort();
  const ctrl = (inflight = new AbortController());
  setStatus("Je lis votre semaine…", true);
  try {
    const drafts = await fetchTasks(text, ctrl.signal);
    cards = mergeCards(cards, drafts, dismissed, newId);
    renderCards();
    setStatus(foundStatus(cards.length, cards.filter((c) => !isPriced(c)).length));
  } catch (err) {
    if (ctrl.signal.aborted) return;
    lastAnalyzed = ""; // let the next change try again
    setStatus(
      (err as Error).message === "rate"
        ? "Beaucoup de demandes en une minute : patientez quelques secondes, puis relancez."
        : "L'analyse automatique ne répond pas pour le moment. Ajoutez vos tâches à la main, c'est rapide.",
    );
  } finally {
    if (inflight === ctrl) inflight = null;
  }
}

function scheduleAnalysis() {
  clearTimeout(debounce);
  debounce = window.setTimeout(() => {
    if (shouldAnalyze(story.value, lastAnalyzed)) void analyse();
  }, 1400);
}

// ---------- Example weeks
function renderChips() {
  $("#chips").innerHTML = USE_CASES.map(
    (u) => `<button class="chip" type="button" data-example="${u.id}">${SECTOR_ICONS[u.id] ?? ""}<span>${u.short}</span></button>`,
  ).join("");
}

function reveal() {
  const done = typing === undefined;
  const text = story.value;
  const ready = pending.filter((c) => done || (c.quote && locateQuote(text, c.quote)));
  if (ready.length) {
    pending = pending.filter((c) => !ready.includes(c));
    cards = [...cards, ...ready];
    renderCards();
  } else renderHighlights();
  if (done && example?.arrived && !pending.length) {
    setStatus(
      example.fallback
        ? `Exemple pré-rempli (${example.label}) : l'analyse automatique ne répond pas pour le moment.`
        : `Exemple analysé par l'IA (${example.label}) : ${cards.length} tâches repérées. Modifiez le texte ou les chiffres, ou racontez votre propre semaine.`,
    );
    example = null;
  }
}

function stopExample() {
  if (typing !== undefined) {
    clearInterval(typing);
    typing = undefined;
  }
  if (example && !example.arrived) inflight?.abort();
  example = null;
  if (pending.length) {
    cards = [...cards, ...pending];
    pending = [];
    renderCards();
  }
}

function playExample(id: string) {
  const u = USE_CASES.find((x) => x.id === id);
  if (!u) return;
  stopExample();
  inflight?.abort();
  clearTimeout(debounce);
  cards = [];
  dismissed = [];
  pending = [];
  story.value = "";
  lastAnalyzed = u.story.trim();
  renderCards();
  fitStory();
  $("#raconter").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  const ex: NonNullable<typeof example> = { label: u.short.toLowerCase(), arrived: false, fallback: false };
  example = ex;
  setStatus("Je lis cette semaine type…", true);

  const ctrl = (inflight = new AbortController());
  fetchTasks(u.story, ctrl.signal)
    .then((drafts) => {
      pending = mergeCards([], drafts, [], newId);
    })
    .catch(() => {
      if (ctrl.signal.aborted) return;
      ex.fallback = true;
      pending = u.tasks.map((t) => ({
        id: newId(), name: t.name, quote: "", count: t.timesPerWeek, per: "week" as Per, people: 1,
        minutesEach: t.minutesEach, nature: t.nature, stability: t.stability, guessed: false,
        hourlyCost: t.hourlyCost, errorCostPerMonth: t.errorCostPerMonth, manual: false,
      }));
    })
    .finally(() => {
      if (inflight === ctrl) inflight = null;
      if (example !== ex) return; // replaced or interrupted
      ex.arrived = true;
      reveal();
    });

  if (reduced()) {
    story.value = u.story;
    fitStory();
    reveal();
    return;
  }
  let i = 0;
  const step = Math.max(2, Math.ceil(u.story.length / 280)); // about 4.5 s whatever the length
  typing = window.setInterval(() => {
    i = Math.min(u.story.length, i + step);
    story.value = u.story.slice(0, i);
    fitStory();
    if (i >= u.story.length) {
      clearInterval(typing);
      typing = undefined;
    }
    reveal();
  }, 16);
}

// ---------- Result: two Mondays, then savings, solutions and estimate
function renderResult() {
  const box = $("#result");
  if (!cards.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const pending = cards.filter((c) => !isPriced(c)).map((c) => esc(c.name || "tâche sans nom"));
  const inputs = cards.filter(isPriced).map(toTaskInput);
  if (!inputs.length) {
    // Only AI guesses so far: no Mondays and no prices built on hours the visitor never gave.
    $("#split").innerHTML = `<p class="pending-note"><strong>Avant de chiffrer, précisez vos tâches</strong> (${pending.join(", ")}) : votre récit ne dit pas combien de fois ni combien de temps. Ajustez leurs chiffres plus haut, ou cliquez sur « C'est à peu près ça » s'ils sont justes.</p>`;
    $("#details").innerHTML = "";
    return;
  }
  const e = buildEstimate(inputs);
  const lostPerWeek = inputs.reduce((s, t) => s + (t.timesPerWeek * t.minutesEach) / 60, 0);
  renderSplit(twoMondays(lostPerWeek, e.hoursSavedPerWeek, leaveNow));
  renderDetails(e, pending);
}

function renderSplit(m: TwoMondays) {
  const day = Math.max(m.leaveNow - DAY_START, 60);
  const lost = Math.min(m.lostPerDay * 60, day);
  const saved = Math.min(m.savedPerDay * 60, lost);
  const pct = (x: number) => `${((x / day) * 100).toFixed(2)}%`;
  const clock = (to: number) => `<p class="clock" data-to="${to}">${formatTime(mondaysShown ? to : DAY_START)}</p>`;
  const ticks = (end: number, at: number) =>
    `<div class="ticks"><span>${formatTime(DAY_START)}</span><span class="end" style="left:${pct(at)}">${formatTime(end)}</span></div>`;
  $("#split").innerHTML = `
    <article class="monday now">
      <div class="scene">${MOON}</div>
      <p class="mlabel">Lundi, aujourd'hui</p>
      ${clock(m.leaveNow)}
      <div class="dayline" aria-hidden="true"><span class="seg core" style="--w:${pct(day - lost)}"></span><span class="seg chores" style="--w:${pct(lost)}"></span></div>
      ${ticks(m.leaveNow, day)}
      <p class="mcap"><strong>${formatTime(m.leaveNow)}.</strong> Le bureau se vide, vous êtes encore là. Chaque jour, ${hm(m.lostPerDay)} partent dans des tâches répétitives.</p>
    </article>
    <article class="monday with">
      <div class="scene">${SUNSET}</div>
      <p class="mlabel">Lundi, avec Tony's Tech</p>
      ${clock(m.leaveWith)}
      <div class="dayline" aria-hidden="true"><span class="seg core" style="--w:${pct(day - lost)}"></span><span class="seg chores" style="--w:${pct(lost - saved)}"></span><span class="seg freed" style="--w:${pct(saved)}"></span></div>
      ${ticks(m.leaveWith, day - saved)}
      <p class="mcap">${
        saved > 0
          ? `<strong>${formatTime(m.leaveWith)}.</strong> Vous partez. ${hm(m.savedPerDay)} rendues chaque jour, en moyenne : la soirée est à vous.`
          : "Avec ces chiffres, rien ne change encore. Ajoutez vos tâches les plus longues ou les plus fréquentes."
      }</p>
    </article>
    <p class="legend"><span><i class="core"></i>votre métier</span><span><i class="chores"></i>tâches répétitives</span><span><i class="freed"></i>temps rendu</span></p>`;
}

/** Runs the two clocks from 09:00 to the leaving times, once, when the scene comes into view. */
function playMondays() {
  mondaysShown = true;
  const split = $("#split");
  split.classList.add("play");
  const clocks = [...split.querySelectorAll<HTMLElement>(".clock")];
  const finish = () => {
    split.querySelectorAll<HTMLElement>(".clock").forEach((c) => (c.textContent = formatTime(Number(c.dataset.to))));
    split.classList.add("done");
  };
  if (reduced()) return finish();
  const start = performance.now();
  const run = (now: number) => {
    const k = Math.min(1, (now - start) / 2600);
    const ease = 1 - Math.pow(1 - k, 3);
    for (const c of clocks) {
      if (!c.isConnected) return finish(); // re-rendered meanwhile
      c.textContent = formatTime(DAY_START + (Number(c.dataset.to) - DAY_START) * ease);
    }
    if (k < 1) requestAnimationFrame(run);
    else finish();
  };
  requestAnimationFrame(run);
}

function renderDetails(e: Estimate, pending: string[]) {
  const box = $("#details");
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
          <h4>${esc(l.name || "Tâche sans nom")}</h4>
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
    ? `<p class="muted small">Pas recommandé pour l'instant, le gain ne justifie pas l'investissement : ${e.skipped.map((s) => esc(s.name || "tâche sans nom")).join(", ")}. On reste honnêtes.</p>`
    : "";
  const toConfirm = pending.length
    ? `<p class="muted small">Pas encore chiffré, faute de chiffres dans votre récit : ${pending.join(", ")}. Précisez-les plus haut pour les ajouter.</p>`
    : "";

  box.innerHTML = e.lines.length
    ? `
    <div class="headline">
      <h2>Au total, vous pouvez récupérer <mark>${hm(e.hoursSavedPerWeek)} par semaine</mark>, soit ${hm(perDay)} par jour.</h2>
      <div class="kpis">
        <div><span class="big" data-count="${Math.round(e.workDaysSavedPerYear)}">${num(e.workDaysSavedPerYear, 0)}</span><span>journées de travail libérées par an</span></div>
        <div><span class="big" data-count="${Math.round(e.euroGainPerYear)}" data-eur>${eur(e.euroGainPerYear)}</span><span>économisés chaque année</span></div>
        <div><span class="big">${!Number.isFinite(e.paybackMonths) ? "—" : e.paybackMonths < 1 ? "&lt; 1" : num(e.paybackMonths)}</span><span>mois pour rentabiliser</span></div>
      </div>
      <p class="kicker small-kicker">Concrètement, chaque année, c'est…</p>
      <div class="equiv">${equivalents(e.hoursSavedPerYear)
        .filter((q) => q.id !== "days")
        .map((q) => `<div><span class="big" data-count="${q.value}">${q.value}</span><span>${q.label}</span></div>`)
        .join("")}</div>
      <p class="lead">Moins de tâches répétitives, c'est aussi moins de fatigue, moins d'erreurs et une équipe disponible pour ce qui compte : vos clients, vos adhérents, votre développement.</p>
    </div>

    <h3>Les solutions, de la plus rentable à la moins rentable</h3>
    ${lines}
    ${skipped}
    ${toConfirm}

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
                `<tr><td>${SOLUTION_INFO[l.solution].title}<br /><small>${esc(l.name || "Tâche sans nom")}</small></td><td>${num(l.hoursSavedPerYear, 0)} h · ${eur(l.euroGainPerYear)}</td><td>${eur(l.setupPrice)}</td><td>${l.monthlyFee ? eur(l.monthlyFee) : "—"}</td></tr>`,
            )
            .join("")}
        </tbody>
        <tfoot><tr><td>Total</td><td>${num(e.hoursSavedPerYear, 0)} h · ${eur(e.euroGainPerYear)}</td><td>${eur(e.totalSetup)}</td><td>${e.totalMonthly ? eur(e.totalMonthly) : "—"}</td></tr></tfoot>
      </table>
      <p class="small">${ISSUER.vat}. Estimation indicative fondée sur votre récit et vos réponses : les gains réels dépendent de vos outils et de votre organisation. Le devis définitif est établi après un appel de diagnostic gratuit de 20 minutes.</p>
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
  if (key === lastCounts || reduced()) return;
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

// The page loaded: let a later deploy retry again (see the inline script in index.html).
try {
  sessionStorage.removeItem("asset-retry");
} catch {
  // storage blocked: nothing to reset
}

// ---------- Dictation
if (speechSupported()) {
  let base = "";
  let listening = false;
  const label = (text: string) => (mic.innerHTML = `${MIC}<span>${text}</span>`);
  const dictation = createDictation({
    text(final, interim) {
      story.value = `${base}${final}${interim ? `${final ? " " : ""}${interim}` : ""}`.slice(0, MAX_TEXT);
      fitStory();
      renderHighlights();
      if (!interim) scheduleAnalysis();
    },
    state(on) {
      listening = on;
      mic.setAttribute("aria-pressed", String(on));
      mic.classList.toggle("on", on);
      label(on ? "J'écoute… Arrêter" : "Dicter");
      if (on) setStatus("Je vous écoute. Parlez naturellement, comme à un ami.");
      else scheduleAnalysis();
    },
    error(code) {
      setStatus(
        code === "not-allowed" || code === "service-not-allowed"
          ? "Micro refusé : vous pouvez écrire votre semaine à la place."
          : code === "no-speech"
            ? "Je n'ai rien entendu. Réessayez, ou écrivez votre semaine."
            : "La dictée ne fonctionne pas sur ce navigateur : vous pouvez écrire votre semaine.",
      );
    },
  });
  label("Dicter");
  mic.hidden = false;
  $("#mic-note").hidden = false; // the browser, not this site, turns the voice into text
  mic.addEventListener("click", () => {
    if (listening) return dictation.stop();
    stopExample();
    base = story.value && !/\s$/.test(story.value) ? `${story.value} ` : story.value;
    try {
      dictation.start();
    } catch {
      /* already listening */
    }
  });
}

// ---------- Events
story.addEventListener("input", () => {
  stopExample();
  fitStory();
  if (!story.value.trim()) {
    inflight?.abort();
    cards = cards.filter((c) => c.manual);
    dismissed = [];
    lastAnalyzed = "";
    renderCards();
    setStatus(DEFAULT_STATUS);
    return;
  }
  renderHighlights();
  scheduleAnalysis();
});

cardsEl.addEventListener("input", (ev) => {
  const el = ev.target as HTMLInputElement | HTMLSelectElement;
  const box = el.closest<HTMLElement>("[data-id]");
  const c = cards.find((x) => x.id === box?.dataset.id);
  const f = el.dataset.f;
  if (!box || !c || !f) return;
  let value: string | number = el.value;
  if (el instanceof HTMLInputElement && el.type === "number") {
    value = Math.max(f === "minutesEach" || f === "people" ? 1 : 0, Number(el.value) || 0);
  }
  Object.assign(c, { [f]: value, manual: true, guessed: false });
  box.querySelector(".tguess")?.remove();
  box.classList.remove("guess");
  box.querySelector("[data-meta]")!.innerHTML = metaHtml(c);
  renderTotals();
});

cardsEl.addEventListener("pointerover", (ev) => hot((ev.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id));
cardsEl.addEventListener("pointerleave", () => hot());
cardsEl.addEventListener("focusin", (ev) => hot((ev.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id));

document.addEventListener("click", (ev) => {
  const el = ev.target as HTMLElement;
  const ex = el.closest<HTMLElement>("[data-example]");
  if (ex) playExample(ex.dataset.example!);
  const rm = el.closest<HTMLElement>("[data-remove]");
  if (rm) {
    const c = cards.find((x) => x.id === rm.dataset.remove);
    if (c) {
      dismissed.push(c); // a removed task never comes back with the next analysis
      cards = cards.filter((x) => x !== c);
      renderCards();
    }
  }
  const ok = el.closest<HTMLElement>("[data-confirm]");
  if (ok) {
    const c = cards.find((x) => x.id === ok.dataset.confirm);
    if (c) {
      Object.assign(c, { manual: true, guessed: false }); // the visitor vouches for these numbers
      renderCards();
    }
  }
  if (el.closest("#add-task")) addManual();
  if (el.closest("#analyse")) {
    stopExample();
    void analyse();
  }
  if (el.id === "print") window.print();
});

$<HTMLInputElement>("#leave").addEventListener("input", (ev) => {
  leaveNow = parseTime((ev.target as HTMLInputElement).value) ?? DEFAULT_LEAVE;
  renderResult();
});

new IntersectionObserver(
  (entries, obs) => {
    if (entries.some((x) => x.isIntersecting) && $("#split").childElementCount) {
      obs.disconnect();
      playMondays();
    }
  },
  { threshold: 0.35 },
).observe($("#split"));

window.addEventListener("beforeprint", () => {
  if (!mondaysShown) playMondays();
  $("#split").classList.add("play", "done");
  $("#split").querySelectorAll<HTMLElement>(".clock").forEach((c) => (c.textContent = formatTime(Number(c.dataset.to))));
});

renderChips();
fitStory();
renderCards();
