export type MetricView = "global" | "team";

export type TeamMetric = {
  name: string;
  ativos: number;
  pendentes: number;
};

export type PortalMetric = {
  title: string;
  description: string;
  color: string;
  /** Falso quando os dados importados do PHC não permitem calcular o indicador. */
  available: boolean;
  teamBreakdown: TeamMetric[];
  summary: { ativos: number; pendentes: number };
  counts: { ativos: number; pendentes: number };
};

export interface HomeContrato {
  vendnm: string | null;
  tipocont: string | null;
  totalr: number | null;
}

const METRICS: { title: string; description: string; color: string; tipo: string | null }[] = [
  { title: "Angariados", description: "Contratos do tipo Novo", color: "hsl(var(--primary))", tipo: "Novo" },
  { title: "Adicionados", description: "Contratos do tipo Existente", color: "hsl(var(--secondary))", tipo: "Existente" },
  { title: "Fidelizados", description: "", color: "hsl(var(--accent-foreground))", tipo: null },
  { title: "Residencial", description: "Contratos do tipo Residencial", color: "hsl(var(--muted-foreground))", tipo: "Residencial" },
  { title: "Novos NIFs", description: "", color: "hsl(var(--foreground))", tipo: null },
];

const roundCents = (value: number) => Math.round(value * 100) / 100;

export function buildHomeMetrics(active: HomeContrato[], pending: HomeContrato[]): PortalMetric[] {
  return METRICS.map(({ title, description, color, tipo }) => {
    const activeRows = tipo ? active.filter((row) => row.tipocont === tipo) : [];
    const pendingRows = tipo ? pending.filter((row) => row.tipocont === tipo) : [];
    const team = new Map<string, TeamMetric>();
    const add = (rows: HomeContrato[], key: "ativos" | "pendentes") =>
      rows.forEach((row) => {
        const name = row.vendnm?.trim() || "Sem vendedor";
        const entry = team.get(name) ?? { name, ativos: 0, pendentes: 0 };
        entry[key] = roundCents(entry[key] + (row.totalr ?? 0));
        team.set(name, entry);
      });
    add(activeRows, "ativos");
    add(pendingRows, "pendentes");

    const sum = (rows: HomeContrato[]) => roundCents(rows.reduce((total, row) => total + (row.totalr ?? 0), 0));
    return {
      title,
      description,
      color,
      available: tipo !== null,
      teamBreakdown: [...team.values()].sort(
        (a, b) => b.ativos + b.pendentes - (a.ativos + a.pendentes) || a.name.localeCompare(b.name, "pt"),
      ),
      summary: { ativos: sum(activeRows), pendentes: sum(pendingRows) },
      counts: { ativos: activeRows.length, pendentes: pendingRows.length },
    };
  });
}
