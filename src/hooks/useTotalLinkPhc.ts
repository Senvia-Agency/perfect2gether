import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { PortalTotalLinkFiltersState } from "@/components/portal-total-link/PortalTotalLinkContext";
import {
  buildHomeMetrics,
  type HomeContrato,
} from "@/components/portal-total-link/portalMetricData";
import {
  PENDING_BO_STATUSES,
  PHC_CONTRATO_COLUMNS,
  PHC_CONTRATO_DETALHE_COLUMNS,
  PHC_PAGE_SIZE,
  PHC_RECLAMACAO_COLUMNS,
  applyContratoFilters,
  applyReclamacaoFilters,
  phcDb,
  type PhcContrato,
  type PhcContratoDetalhe,
  type PhcContratoScope,
  type PhcReclamacao,
  type PhcReclamacaoDetalhe,
} from "@/lib/total-link/phc";

const STALE_TIME = 5 * 60 * 1000;

export interface PhcPage<T> {
  rows: T[];
  total: number;
}

/** Espera que se pare de escrever antes de voltar a pesquisar. */
export function useDebouncedFilters(filters: PortalTotalLinkFiltersState, delay = 400) {
  const [debounced, setDebounced] = useState(filters);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(filters), delay);
    return () => clearTimeout(timer);
  }, [filters, delay]);
  return debounced;
}

export function usePhcContratos(scope: PhcContratoScope, filters: PortalTotalLinkFiltersState, page: number) {
  return useQuery({
    queryKey: ["tl-phc-contratos", scope, filters, page],
    staleTime: STALE_TIME,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }): Promise<PhcPage<PhcContrato>> => {
      const query = applyContratoFilters(
        phcDb.from("tl_phc_contratos").select<string, PhcContrato>(PHC_CONTRATO_COLUMNS, { count: "exact" }),
        scope,
        filters,
      );
      const { data, count, error } = await query
        .order("datac", { ascending: false, nullsFirst: false })
        .order("ninterno", { ascending: false })
        .range(page * PHC_PAGE_SIZE, (page + 1) * PHC_PAGE_SIZE - 1)
        .abortSignal(signal);
      if (error) throw error;
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
}

export function usePhcContratoDetalhe(stamp: string | undefined) {
  return useQuery({
    queryKey: ["tl-phc-contrato", stamp],
    enabled: !!stamp,
    staleTime: STALE_TIME,
    queryFn: async () => {
      const { data, error } = await phcDb
        .from("tl_phc_contratos")
        .select(PHC_CONTRATO_DETALHE_COLUMNS)
        .eq("u_contratosstamp", stamp!)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as PhcContratoDetalhe | null;
    },
  });
}

export function usePhcReclamacoes(filters: PortalTotalLinkFiltersState, page: number) {
  return useQuery({
    queryKey: ["tl-phc-reclamacoes", filters, page],
    staleTime: STALE_TIME,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }): Promise<PhcPage<PhcReclamacao>> => {
      const query = applyReclamacaoFilters(
        phcDb.from("tl_phc_reclamacoes").select<string, PhcReclamacao>(PHC_RECLAMACAO_COLUMNS, { count: "exact" }),
        filters,
      );
      // Pelo número e não pela data: há registos no PHC com o ano mal escrito.
      const { data, count, error } = await query
        .order("nreclamcl", { ascending: false })
        .range(page * PHC_PAGE_SIZE, (page + 1) * PHC_PAGE_SIZE - 1)
        .abortSignal(signal);
      if (error) throw error;
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
}

export function usePhcReclamacaoDetalhe(stamp: string | undefined) {
  return useQuery({
    queryKey: ["tl-phc-reclamacao", stamp],
    enabled: !!stamp,
    staleTime: STALE_TIME,
    queryFn: async () => {
      const { data, error } = await phcDb
        .from("tl_phc_reclamacoes")
        .select("problema,resolucao,csucesso")
        .eq("u_reclamclstamp", stamp!)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as PhcReclamacaoDetalhe | null;
    },
  });
}

/** Ciclo de entrada do contrato mais recente e data da última importação do PHC. */
export function usePhcCurrentCycle() {
  return useQuery({
    queryKey: ["tl-phc-current-cycle"],
    staleTime: STALE_TIME,
    queryFn: async () => {
      const { data, error } = await phcDb
        .from("tl_phc_contratos")
        .select("cicloentr,anoentr,imported_at")
        .gt("anoentr", 0)
        .not("cicloentr", "is", null)
        .order("datac", { ascending: false, nullsFirst: false })
        .order("ninterno", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data
        ? { cycle: String(data.cicloentr), year: String(data.anoentr), importedAt: String(data.imported_at) }
        : null;
    },
  });
}

export function usePhcHomeMetrics(cycle: string | undefined, year: string | undefined) {
  return useQuery({
    queryKey: ["tl-phc-home", cycle, year],
    enabled: !!cycle && !!year,
    staleTime: STALE_TIME,
    queryFn: async () => {
      const columns = "vendnm,tipocont,totalr";
      const [active, pending] = await Promise.all([
        phcDb
          .from("tl_phc_contratos")
          .select(columns)
          .eq("ano", year!)
          .eq("ciclo", cycle!)
          .eq("statusb", "Ativo"),
        // Por ativar: conta no ciclo previsto; sem previsão, no ciclo de entrada.
        phcDb
          .from("tl_phc_contratos")
          .select(columns)
          .in("statusb", PENDING_BO_STATUSES)
          .or(
            `and(anoprev.eq.${year},cicloprev.eq.${cycle}),and(anoprev.eq.0,anoentr.eq.${year},cicloentr.eq.${cycle})`,
          ),
      ]);
      if (active.error) throw active.error;
      if (pending.error) throw pending.error;
      return buildHomeMetrics(
        (active.data ?? []) as unknown as HomeContrato[],
        (pending.data ?? []) as unknown as HomeContrato[],
      );
    },
  });
}

export interface PhcClienteResumo {
  nif: string;
  nome: string;
  email: string;
  telefone: string;
  codigoCrc: string;
  validadeCrc: string;
  dataContrato: string;
  prazoMeses: string;
  totalReceita: number | null;
}

/** Cliente pelo NIF, com o contrato mais recente. Devolve null quando não existe no PHC. */
export async function fetchPhcClienteByNif(nif: string): Promise<PhcClienteResumo | null> {
  const { data: cliente, error } = await phcDb
    .from("tl_phc_clientes")
    .select("no,nome,ncont,email,telefone,tlmvl,u_codcrc,u_datacrc")
    .eq("ncont", nif)
    .order("inactivo", { ascending: true })
    .order("no", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!cliente) return null;

  const { data: contrato, error: contratoError } = await phcDb
    .from("tl_phc_contratos")
    .select("datac,prazo,totalr")
    .eq("no", cliente.no)
    .order("datac", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (contratoError) throw contratoError;

  return {
    nif: cliente.ncont ?? nif,
    nome: cliente.nome ?? "",
    email: cliente.email ?? "",
    telefone: cliente.tlmvl || cliente.telefone || "",
    codigoCrc: cliente.u_codcrc ?? "",
    validadeCrc: cliente.u_datacrc?.slice(0, 10) ?? "",
    dataContrato: contrato?.datac?.slice(0, 10) ?? "",
    prazoMeses: contrato?.prazo ? String(contrato.prazo) : "",
    totalReceita: contrato?.totalr ?? null,
  };
}
