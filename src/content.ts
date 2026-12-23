import type { Nature, Solution, Stability, TaskInput } from "./engine";

export const NATURE_LABEL: Record<Nature, string> = {
  tool: "Un logiciel courant sait déjà le faire (réservation, paiement, signature, rappels)",
  copy: "On recopie des informations d'un outil à un autre, toujours de la même façon",
  text: "On lit, trie ou rédige des e-mails, des demandes ou des documents",
  specific: "C'est une façon de travailler propre à nous, aucun outil ne la couvre",
};

export const STABILITY_LABEL: Record<Stability, string> = {
  stable: "Toujours pareil",
  partial: "Souvent pareil, avec des exceptions",
  unstable: "Chaque cas est différent",
};

export const SOLUTION_INFO: Record<
  Solution,
  { title: string; short: string; what: string; benefit: string }
> = {
  tool: {
    title: "Mise en place d'un outil adapté",
    short: "Outil adapté",
    what: "On choisit et configure le logiciel adapté à cette tâche (facturation, réservation en ligne, planning, signature électronique…) et on forme votre équipe.",
    benefit: "Le logiciel fait le travail répétitif à votre place, et votre équipe arrête de le faire à la main.",
  },
  automation: {
    title: "Automatisation entre vos outils",
    short: "Automatisation",
    what: "Vos logiciels se parlent tout seuls (Make, n8n ou Zapier) : plus de copier-coller, plus de ressaisie, plus d'oubli.",
    benefit: "Ce qui était recopié ou relancé à la main part tout seul, sans oubli ni erreur, et les heures reviennent à votre équipe.",
  },
  ai: {
    title: "Assistant IA dans vos tâches",
    short: "Assistant IA",
    what: "Une IA lit, trie et prépare les réponses à vos e-mails, demandes ou documents. Vous gardez la main : vous relisez et validez.",
    benefit: "Des réponses en minutes au lieu d'heures, moins de charge mentale, et des clients servis plus vite.",
  },
  custom: {
    title: "Petit outil sur mesure",
    short: "Outil sur mesure",
    what: "Une application simple, construite autour de votre façon de travailler, quand aucun logiciel du marché ne convient.",
    benefit: "Un outil qui colle exactement à votre métier, au lieu de tordre votre organisation pour un logiciel.",
  },
};

export interface UseCase {
  id: string;
  label: string;
  /** Chip label for the example stories. */
  short: string;
  emoji: string;
  pitch: string;
  /** Example week, typed into the box and analysed like a visitor's story. */
  story: string;
  /** Fallback when the AI does not answer. */
  tasks: TaskInput[];
}

const t = (
  name: string,
  timesPerWeek: number,
  minutesEach: number,
  nature: Nature,
  errorCostPerMonth = 0,
  stability: Stability = "stable",
  hourlyCost = 30,
): TaskInput => ({
  name,
  timesPerWeek,
  minutesEach,
  nature,
  stability,
  errorCostPerMonth,
  hourlyCost,
});

export const USE_CASES: UseCase[] = [
  {
    id: "asso",
    label: "Association, club, ligue",
    short: "Club de judo",
    story:
      "Je suis secrétaire d'un club de judo de 250 adhérents. En septembre, je saisis chaque inscription à la main : le formulaire papier, puis le tableur, puis le logiciel de la fédération, une dizaine de minutes par dossier, et on en a trente par semaine à la rentrée. Le lundi soir, je passe deux heures à relancer les familles qui n'ont pas payé la cotisation. Je réponds aussi tous les jours aux questions des parents par e-mail, ça me prend une demi-heure. Et chaque vendredi, je refais le planning des cours et des compétitions, à peu près une heure.",
    emoji: "🤝",
    pitch: "Vos bénévoles et salariés passent leurs soirées sur les inscriptions, les cotisations et les relances ? Rendez-leur ce temps pour votre projet associatif.",
    tasks: [
      t("Inscriptions des adhérents (formulaires, PDF, saisie)", 30, 10, "copy"),
      t("Relances de cotisations impayées", 15, 8, "copy", 150),
      t("Réponses aux questions par e-mail", 40, 5, "text", 0, "partial"),
      t("Convocations et plannings des activités", 5, 30, "tool"),
    ],
  },
  {
    id: "cabinet",
    label: "Cabinet comptable, avocat, conseil",
    short: "Cabinet comptable",
    story:
      "On est cinq au cabinet. Chaque collaborateur passe environ une heure par jour à relancer les clients pour les pièces manquantes, par mail puis par téléphone. Les justificatifs arrivent de partout, mail, WhatsApp, papier, et quelqu'un les trie et les renomme : une soixantaine par semaine, quatre ou cinq minutes chacun. Ensuite on ressaisit les factures dans le logiciel comptable, une vingtaine par semaine, un quart d'heure chacune. Les comptes rendus de rendez-vous, je les tape le soir, une dizaine par semaine, une demi-heure chacun.",
    emoji: "📁",
    pitch: "Collecte des pièces, saisie, relances, comptes rendus : vos collaborateurs facturent moins d'heures qu'ils n'en travaillent. Récupérez ce temps facturable.",
    tasks: [
      t("Relances clients pour les pièces manquantes", 25, 10, "copy", 300),
      t("Tri et classement des documents reçus", 60, 4, "text"),
      t("Rédaction de comptes rendus et courriers types", 10, 30, "text", 0, "partial", 60),
      t("Ressaisie de données entre logiciels", 20, 15, "copy", 200, "stable", 45),
    ],
  },
  {
    id: "commerce",
    label: "Restaurant, commerce de bouche",
    short: "Restaurant",
    story:
      "J'ai un restaurant de 40 couverts. Le téléphone sonne sans arrêt pendant le service pour les réservations, une soixantaine d'appels par semaine, trois minutes chacun, et je les note sur un cahier. Le dimanche soir, je fais les commandes fournisseurs et l'inventaire sur papier, ça me prend deux heures et demie. Je réponds aussi aux avis Google et aux messages Instagram quand j'ai le temps, une quinzaine par semaine, cinq minutes chacun.",
    emoji: "🍽️",
    pitch: "Le téléphone sonne en plein service, les réservations sont notées sur un cahier, les avis Google ne sont jamais demandés ? Chaque table vide est du chiffre perdu.",
    tasks: [
      t("Réservations prises au téléphone", 60, 3, "tool", 400),
      t("Commandes fournisseurs et inventaire", 3, 45, "copy", 150),
      t("Réponses aux avis et messages en ligne", 15, 5, "text", 0, "partial"),
    ],
  },
  {
    id: "beaute",
    label: "Salon de coiffure, barbier, institut",
    short: "Salon de coiffure",
    story:
      "Je tiens un salon de coiffure avec deux employées. On prend une cinquantaine de rendez-vous par semaine au téléphone et sur Instagram, trois minutes chacun, le temps de trouver un créneau dans le cahier. Trois ou quatre clientes par semaine ne viennent pas, alors la veille j'envoie les rappels à la main par SMS, vingt minutes chaque soir. Et je n'ai jamais le temps de demander des avis Google.",
    emoji: "✂️",
    pitch: "Rendez-vous oubliés, créneaux vides, clients qui ne reviennent pas : un salon perd souvent plusieurs centaines d'euros par mois sans le voir.",
    tasks: [
      t("Prise de rendez-vous par téléphone et messages", 50, 3, "tool"),
      t("Rendez-vous non honorés (rappels manuels)", 10, 5, "tool", 500),
      t("Demandes d'avis Google et relances clients", 20, 3, "copy"),
    ],
  },
  {
    id: "artisan",
    label: "Artisan, BTP, dépannage",
    short: "Plombier",
    story:
      "Je suis plombier, seul avec un apprenti. Les devis, je les fais le soir sur Word : environ huit par semaine, quarante minutes chacun. Les factures, une dizaine par semaine, un quart d'heure chacune. Et je relance les clients qui ne paient pas, souvent deux ou trois fois, ça me prend une heure par semaine. Le matin, je passe une demi-heure au téléphone pour caler les interventions de la journée.",
    emoji: "🛠️",
    pitch: "Les devis et factures se font le soir, après les chantiers. Envoyez-les depuis le chantier et faites-vous payer plus vite.",
    tasks: [
      t("Rédaction des devis", 8, 40, "tool", 300),
      t("Facturation et relances de paiement", 10, 15, "copy", 400),
      t("Planification des interventions", 15, 8, "tool", 0, "partial"),
    ],
  },
];

export const ISSUER = {
  name: "Tony Duong EI – Tony's Tech",
  address: "61 rue de Lyon, 75012 Paris",
  siret: "882 654 346 00031",
  email: "tonys.tech.official@gmail.com",
  phone: "07 68 01 20 72",
  vat: "TVA non applicable, article 293 B du Code général des impôts",
};
