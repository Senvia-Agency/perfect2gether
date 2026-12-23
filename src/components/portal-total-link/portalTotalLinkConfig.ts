import { ClipboardCheck, Plus, Search, Users, type LucideIcon } from "lucide-react";

export type PortalTotalLinkSectionKey = "home" | "contratos" | "ids" | "pendentes" | "reclamacoes" | "rh";

export interface PortalTotalLinkSectionAction {
  label: string;
  icon: LucideIcon;
}

export interface PortalTotalLinkSection {
  key: PortalTotalLinkSectionKey;
  label: string;
  path: string;
  title: string;
  description: string;
  action?: PortalTotalLinkSectionAction;
}

export const portalTotalLinkSections: PortalTotalLinkSection[] = [
  {
    key: "home",
    label: "Home",
    path: "/portal-total-link/home",
    title: "Home",
    description: "",
  },
  {
    key: "contratos",
    label: "Contratos",
    path: "/portal-total-link/contratos",
    title: "Contratos",
    description: "Consulta dos contratos registados no PHC CS.",
    action: {
      label: "Adicionar",
      icon: Plus,
    },
  },
  {
    key: "ids",
    label: "ID´s",
    path: "/portal-total-link/ids",
    title: "ID´s",
    description: "Contratos com subsidiação extra, downgrade, desconto de aquisição ou outros identificadores.",
    action: {
      label: "Revisão",
      icon: ClipboardCheck,
    },
  },
  {
    key: "pendentes",
    label: "Pendentes",
    path: "/portal-total-link/pendentes",
    title: "Pendentes",
    description: "Contratos por ativar ou marcados como pendentes no PHC CS.",
    action: {
      label: "Pesquisar",
      icon: Search,
    },
  },
  {
    key: "reclamacoes",
    label: "Reclamações",
    path: "/portal-total-link/reclamacoes",
    title: "Reclamações",
    description: "Reclamações de clientes registadas no PHC CS.",
    action: {
      label: "Adicionar",
      icon: Plus,
    },
  },
  {
    key: "rh",
    label: "RH",
    path: "/portal-total-link/rh",
    title: "Recursos Humanos",
    description: "Gestão de férias, ausências e presenças da equipa.",
    action: {
      label: "Marcar",
      icon: Users,
    },
  },
];

const FIRST_PHC_YEAR = 2018;
const currentYear = new Date().getFullYear();

export const portalTotalLinkHomeCycleOptions = Array.from({ length: 13 }, (_, index) => {
  const cycle = String(index + 1);

  return { value: cycle, label: `Ciclo ${cycle}` };
});

export const portalTotalLinkHomeYearOptions = Array.from(
  { length: currentYear + 2 - FIRST_PHC_YEAR },
  (_, index) => {
    const year = String(currentYear + 1 - index);

    return { value: year, label: year };
  },
);

export const portalTotalLinkCycleOptions = [
  { value: "all", label: "Todos os ciclos" },
  ...portalTotalLinkHomeCycleOptions,
];

export const portalTotalLinkYearOptions = [
  { value: "all", label: "Todos os anos" },
  ...portalTotalLinkHomeYearOptions,
];

const toOptions = (allLabel: string, values: string[]) => [
  { value: "all", label: allLabel },
  ...values.map((value) => ({ value, label: value })),
];

// Os valores são os textos exatos usados no PHC CS.
export const portalTotalLinkCommercialStatusOptions = toOptions("Todos os estados comerciais", [
  "Entregue",
  "Pendente Entrega",
]);

export const portalTotalLinkBoStatusOptions = toOptions("Todos os estados BO", [
  "Ativo",
  "Submetido Ativação",
  "Em Validação",
  "Pendente",
  "Cancelado",
]);

export const portalTotalLinkComplaintStatusOptions = [
  { value: "all", label: "Todos os estados" },
  { value: "Inserido", label: "Inserido" },
  { value: "Atribuido", label: "Atribuído" },
  { value: "Em Resolução", label: "Em Resolução" },
  { value: "Resolvido", label: "Resolvido" },
  { value: "Fechado", label: "Fechado" },
];
