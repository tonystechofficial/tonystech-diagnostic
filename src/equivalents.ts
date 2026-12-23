// Turn yearly hours saved into equivalents people can picture.

export interface Equivalent {
  id: "days" | "holidays" | "fulltime" | "evenings";
  value: number;
  label: string;
}

/** French legal yearly working time for a full-time job. */
export const FULL_TIME_HOURS_PER_YEAR = 1607;

export function equivalents(hoursPerYear: number): Equivalent[] {
  const all: Equivalent[] = [
    { id: "days", value: Math.round(hoursPerYear / 7), label: "journées de travail libérées" },
    { id: "holidays", value: Math.floor(hoursPerYear / 35) /* never overstate */, label: "semaines de vacances en plus" },
    {
      id: "fulltime",
      value: Math.round((hoursPerYear / FULL_TIME_HOURS_PER_YEAR) * 100),
      label: "% d'un poste à temps plein",
    },
    { id: "evenings", value: Math.round(hoursPerYear / 3), label: "soirées de 3 h rendues à votre équipe" },
  ];
  return all.filter((e) => e.value > 0);
}
