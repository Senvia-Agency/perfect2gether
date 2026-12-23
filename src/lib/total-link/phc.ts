import { format, addDays } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { PortalTotalLinkFiltersState } from "@/components/portal-total-link/PortalTotalLinkContext";

// As tabelas tl_phc_* são uma cópia só de leitura do PHC CS da Totallink e ainda não constam do types.ts gerado.
export const phcDb = supabase as unknown as SupabaseClient;

export const PHC_PAGE_SIZE = 25;

export interface PhcContrato {
  u_contratosstamp: string;
  no: number | null;
  nome: string | null;
  ncont: string | null;
  ninterno: number | null;
  ncontrato: string | null;
  vendnm: string | null;
  tipocont: string | null;
  statusc: string | null;
  statusb: string | null;
  datac: string | null;
  datasb: string | null;
  usrdata: string | null;
  ano: number | null;
  ciclo: string | null;
  anoentr: number | null;
  cicloentr: string | null;
  rinicial: number | null;
  rfinal: number | null;
  totalr: number | null;
  prazo: number | null;
  segmento: string | null;
  pendentesb: boolean | null;
  pendentesrep: boolean | null;
  idsubextra: boolean | null;
  iddowng: boolean | null;
  iddescaqui: boolean | null;
  idoutros: boolean | null;
}

// As observações do backoffice (obsb) podem ter mais de 100 KB: só são pedidas no detalhe.
export const PHC_CONTRATO_COLUMNS =
  "u_contratosstamp,no,nome,ncont,ninterno,ncontrato,vendnm,tipocont,statusc,statusb,datac,datasb,usrdata,ano,ciclo,anoentr,cicloentr,rinicial,rfinal,totalr,prazo,segmento,pendentesb,pendentesrep,idsubextra,iddowng,iddescaqui,idoutros";

export interface PhcContratoDetalhe {
  obsc: string | null;
  obsb: string | null;
  portab: string | null;
  portped: string | null;
  dataportab: string | null;
  datainst: string | null;
  envequip: string | null;
  felect: string | null;
  responsbo: string | null;
}

export const PHC_CONTRATO_DETALHE_COLUMNS =
  "obsc,obsb,portab,portped,dataportab,datainst,envequip,felect,responsbo";

export interface PhcReclamacao {
  u_reclamclstamp: string;
  nreclamcl: number | null;
  nprocess: string | null;
  nome: string | null;
  ncont: string | null;
  vendnm: string | null;
  datar: string | null;
  dataa: string | null;
  datac: string | null;
  status: string | null;
  assunto: string | null;
  subassunto: string | null;
}

export const PHC_RECLAMACAO_COLUMNS =
  "u_reclamclstamp,nreclamcl,nprocess,nome,ncont,vendnm,datar,dataa,datac,status,assunto,subassunto";

export interface PhcReclamacaoDetalhe {
  problema: string | null;
  resolucao: string | null;
  csucesso: string | null;
}

export type PhcContratoScope = "contratos" | "ids" | "pendentes";

const ID_FLAGS = [
  { key: "idsubextra", label: "Subsidiação extra" },
  { key: "iddowng", label: "Downgrade" },
  { key: "iddescaqui", label: "Desconto aquisição" },
  { key: "idoutros", label: "Outros" },
] as const;

export const PENDING_BO_STATUSES = ["Pendente", "Submetido Ativação", "Em Validação"];
const PENDING_STATUS_FILTER = `statusb.in.(${PENDING_BO_STATUSES.map((s) => `"${s}"`).join(",")}),statusb.is.null`;

/** Texto livre para um padrão ilike entre aspas; os caracteres especiais e os acentos aceitam qualquer letra. */
export function toLikePattern(text: string, ignoreAccents = false): string {
  let value = text.trim().replace(/\s+/g, " ").replace(/[%*\\"]/g, "_");
  value = value.replace(/[^\x20-\x7e]/g, "_");
  if (ignoreAccents) value = value.replace(/[aeiouc]/gi, "_");
  return `%${value}%`;
}

function isInteger(text: string) {
  return /^\d{1,15}$/.test(text);
}

interface FilterableQuery {
  or(filters: string): this;
  ilike(column: string, pattern: string): this;
  eq(column: string, value: unknown): this;
  gte(column: string, value: unknown): this;
  lt(column: string, value: unknown): this;
}

function applyPeriod<Q extends FilterableQuery>(query: Q, column: string, filters: PortalTotalLinkFiltersState): Q {
  const { from, to } = filters.period ?? {};
  if (from) query = query.gte(column, format(from, "yyyy-MM-dd"));
  if (to ?? from) query = query.lt(column, format(addDays(to ?? from!, 1), "yyyy-MM-dd"));
  return query;
}

function applyPeople<Q extends FilterableQuery>(query: Q, filters: PortalTotalLinkFiltersState): Q {
  const client = filters.clientQuery.trim();
  if (client) {
    const pattern = toLikePattern(client);
    query = query.or(`nome.ilike."${pattern}",ncont.ilike."${pattern}"`);
  }
  if (filters.sellerQuery.trim()) query = query.ilike("vendnm", toLikePattern(filters.sellerQuery, true));
  return query;
}

export function applyContratoFilters<Q extends FilterableQuery>(
  query: Q,
  scope: PhcContratoScope,
  filters: PortalTotalLinkFiltersState,
): Q {
  if (scope === "ids") query = query.or(ID_FLAGS.map(({ key }) => `${key}.is.true`).join(","));
  if (scope === "pendentes") {
    query = query.or(`pendentesb.is.true,pendentesrep.is.true,${PENDING_STATUS_FILTER}`);
  }

  query = applyPeople(applyPeriod(query, "datac", filters), filters);

  const contract = filters.contractQuery.trim();
  if (contract) {
    const byNumber = isInteger(contract) ? `,ninterno.eq.${contract}` : "";
    query = query.or(`ncontrato.ilike."${toLikePattern(contract)}"${byNumber}`);
  }
  // Enquanto o contrato não ativa, o PHC deixa ano = 0 e só tem o ciclo de entrada.
  if (filters.cycle !== "all") {
    query = query.or(`and(ano.gt.0,ciclo.eq.${filters.cycle}),and(ano.eq.0,cicloentr.eq.${filters.cycle})`);
  }
  if (filters.year !== "all") {
    query = query.or(`ano.eq.${filters.year},and(ano.eq.0,anoentr.eq.${filters.year})`);
  }
  if (filters.commercialStatus !== "all") query = query.eq("statusc", filters.commercialStatus);
  if (filters.boStatus !== "all") query = query.eq("statusb", filters.boStatus);
  return query;
}

export function applyReclamacaoFilters<Q extends FilterableQuery>(query: Q, filters: PortalTotalLinkFiltersState): Q {
  query = applyPeople(applyPeriod(query, "datar", filters), filters);
  const process = filters.contractQuery.trim();
  if (process) {
    const byNumber = isInteger(process) ? `,nreclamcl.eq.${process}` : "";
    query = query.or(`nprocess.ilike."${toLikePattern(process)}"${byNumber}`);
  }
  if (filters.complaintStatus !== "all") query = query.eq("status", filters.complaintStatus);
  return query;
}

export function contratoIdLabels(contrato: PhcContrato): string[] {
  return ID_FLAGS.filter(({ key }) => contrato[key]).map(({ label }) => label);
}

export function contratoPendingLabels(contrato: PhcContrato): string[] {
  return [
    contrato.pendentesb ? "Backoffice" : null,
    contrato.pendentesrep ? "Representante" : null,
    !contrato.statusb || PENDING_BO_STATUSES.includes(contrato.statusb) ? "Por ativar" : null,
  ].filter(Boolean) as string[];
}

export function contratoNumber(contrato: PhcContrato): string {
  return contrato.ncontrato && contrato.ncontrato !== "0" ? contrato.ncontrato : "—";
}

export function contratoCycle(contrato: PhcContrato): string {
  if (contrato.ano && contrato.ciclo) return `${contrato.ciclo}/${contrato.ano}`;
  if (contrato.anoentr && contrato.cicloentr) return `${contrato.cicloentr}/${contrato.anoentr} (entrada)`;
  return "—";
}
