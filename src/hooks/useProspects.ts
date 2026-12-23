import { API_EXTRACTIONS_BLOCKED, API_CREDITS_MESSAGE } from '@/lib/api-extraction-credits';
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { invokeFunction } from "@/lib/invokeFunction";
import { useAuth } from "@/contexts/AuthContext";
import { useModules } from "@/hooks/useModules";
import { useTeamFilter } from "@/hooks/useTeamFilter";
import { SERVER_PAGE_SIZE, fetchAllRows } from "@/lib/fetch-all-rows";
import {
  buildProspectPayload,
  createEmptyImportResult,
  isDuplicateConflictError,
  mapProspectsError,
  normalizeEmail,
  normalizeIdentifierValue,
} from "@/lib/prospects/import";
import { toast } from "sonner";
import type { DistributeProspectsPayload, Prospect, ProspectImportResult, ProspectSalesperson } from "@/types/prospects";

export function useProspects() {
  const { organization } = useAuth();
  const { modules } = useModules();
  const { dataScope, isTeamLeader, teamMemberIds, currentUserId } = useTeamFilter();
  // Só o alcance do utilizador. O colaborador escolhido noutros ecrãs não conta aqui:
  // esta página tem o seu próprio filtro, e a lista aparecia vazia sem explicação.
  const visibleUserIds = dataScope === "all"
    ? null
    : [currentUserId, ...(dataScope === "team" && isTeamLeader ? teamMemberIds : [])].filter((id): id is string => !!id);

  return useQuery({
    queryKey: ["prospects", organization?.id, visibleUserIds],
    queryFn: async () => {
      if (!organization?.id) return [] as Prospect[];

      const client = supabase as any;
      try {
        return await fetchAllRows<Prospect>((after, end) => {
          let query = client
            .from("prospects")
            .select("*")
            .eq("organization_id", organization.id)
            .gt("id", after)
            .lte("id", end)
            .order("id")
            .limit(SERVER_PAGE_SIZE);

          // Comercial vê só os seus; líder de equipa, os da equipa; admin, todos.
          if (visibleUserIds) query = query.in("assigned_to", visibleUserIds);
          return query;
        });
      } catch (error) {
        throw new Error(mapProspectsError(error));
      }
    },
    enabled: !!organization?.id && modules.prospects,
  });
}

export function useProspectSalespeople() {
  const { organization } = useAuth();
  const { modules } = useModules();

  return useQuery({
    queryKey: ["prospect-salespeople", organization?.id],
    queryFn: async () => {
      if (!organization?.id) return [] as ProspectSalesperson[];

      const { data, error } = await (supabase as any).rpc("get_org_salespeople", {
        p_org_id: organization.id,
      });

      if (error) throw new Error(mapProspectsError(error));
      return (data || []) as ProspectSalesperson[];
    },
    enabled: !!organization?.id && modules.prospects,
  });
}

export function useImportProspects() {
  const { organization, user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      fileName,
      rows,
    }: {
      fileName: string;
      rows: Record<string, unknown>[];
    }): Promise<ProspectImportResult> => {
      if (!organization?.id) throw new Error("Sem organização ativa.");

      const client = supabase as any;
      const result = createEmptyImportResult();
      const existingRows = await fetchAllRows<{ id: string; nif?: string | null; cpe?: string | null; email?: string | null }>((after, end) =>
        client
          .from("prospects")
          .select("id, nif, cpe, email")
          .eq("organization_id", organization.id)
          .gt("id", after)
          .lte("id", end)
          .order("id")
          .limit(SERVER_PAGE_SIZE)
      ).catch((existingError) => {
        throw new Error(`Erro ao validar duplicados: ${mapProspectsError(existingError)}`);
      });

      const existingPairMap = new Map<string, string>();
      const existingEmailMap = new Map<string, string>();

      for (const item of existingRows) {
        const nif = normalizeIdentifierValue(item.nif);
        const cpe = normalizeIdentifierValue(item.cpe);
        const email = normalizeEmail(item.email);

        if (nif && cpe) existingPairMap.set(`${nif}::${cpe}`, item.id);
        if (email) existingEmailMap.set(email, item.id);
      }

      const queuedPairKeys = new Set<string>();
      const queuedEmailKeys = new Set<string>();
      const prospectsToInsert: Record<string, unknown>[] = [];
      const prospectsToUpdate: Array<{ id: string; payload: Record<string, unknown> }> = [];

      for (const row of rows) {
        try {
          const payload = buildProspectPayload({
            row,
            fileName,
            organizationId: organization.id,
            userId: user?.id,
          });

          if (!payload.company_name) {
            result.skipped += 1;
            continue;
          }

          const pairKey = payload.nif && payload.cpe ? `${payload.nif}::${payload.cpe}` : null;
          const emailKey = payload.email ? normalizeEmail(payload.email) : null;

          const duplicatedInFile =
            (pairKey && queuedPairKeys.has(pairKey)) ||
            (emailKey && queuedEmailKeys.has(emailKey));

          if (duplicatedInFile) {
            result.skipped += 1;
            continue;
          }

          const existingId =
            (pairKey ? existingPairMap.get(pairKey) : null) ||
            (emailKey ? existingEmailMap.get(emailKey) : null);

          if (pairKey) queuedPairKeys.add(pairKey);
          if (emailKey) queuedEmailKeys.add(emailKey);

          if (existingId) {
            prospectsToUpdate.push({ id: existingId, payload });
            continue;
          }

          prospectsToInsert.push(payload);
        } catch (error) {
          result.failed += 1;
          result.firstError ??= `Erro ao preparar linha: ${mapProspectsError(error)}`;
        }
      }

      const insertSingle = async (payload: Record<string, unknown>) => {
        const { error } = await client.from("prospects").insert(payload);

        if (!error) {
          result.inserted += 1;
          return;
        }

        if (isDuplicateConflictError(error)) {
          result.skipped += 1;
          return;
        }

        result.failed += 1;
        result.firstError ??= mapProspectsError(error);
      };

      const updateSingle = async ({ id, payload }: { id: string; payload: Record<string, unknown> }) => {
        const { error } = await client.from("prospects").update(payload).eq("id", id);

        if (!error) {
          result.updated += 1;
          return;
        }

        result.failed += 1;
        result.firstError ??= mapProspectsError(error);
      };

      for (let index = 0; index < prospectsToInsert.length; index += 200) {
        const chunk = prospectsToInsert.slice(index, index + 200);
        const { error } = await client.from("prospects").insert(chunk);

        if (!error) {
          result.inserted += chunk.length;
          continue;
        }

        for (const payload of chunk) {
          await insertSingle(payload);
        }
      }

      for (const prospect of prospectsToUpdate) {
        await updateSingle(prospect);
      }

      return result;
    },
    onSuccess: ({ inserted, updated, skipped, failed, firstError }) => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });

      if (failed > 0) {
        toast.warning(`${inserted} novos • ${updated} atualizados • ${skipped} ignorados • ${failed} falhados`);
        if (firstError) toast.error(firstError);
        return;
      }

      toast.success(`${inserted} novos • ${updated} atualizados${skipped ? ` • ${skipped} ignorados` : ""}`);
    },
    onError: (error: Error) => {
      toast.error(mapProspectsError(error));
    },
  });
}

type ProspectJobResult = { inserted: number; updated: number; skipped: number; total: number };
export type ProspectJobProgress = { percent: number; label: string };

async function runProspectJob(
  body: Record<string, unknown>,
  onProgress?: (status: string, progress?: ProspectJobProgress) => void,
): Promise<ProspectJobResult> {
  onProgress?.("starting");
  const startData = await invokeFunction<{ jobId: string }>("generate-prospects", body);
  const jobId = startData?.jobId;
  if (!jobId) throw new Error("Sem ID de job retornado");

  onProgress?.("running");
  const isMj = body.source === "mj";
  const maxPollTime = (isMj ? 45 : 10) * 60 * 1000;
  const pollInterval = isMj ? 5000 : 8000;
  const startTime = Date.now();

  while (true) {
    if (Date.now() - startTime > maxPollTime) {
      throw new Error(isMj
        ? "A pesquisa continua em segundo plano; os prospects aparecem quando terminar."
        : "A geração excedeu o tempo máximo de 10 minutos");
    }

    await new Promise((r) => setTimeout(r, pollInterval));

    const checkData = await invokeFunction<{ status: string; result?: ProspectJobResult; error?: string; progress?: ProspectJobProgress }>(
      "check-prospect-job",
      { jobId },
    );

    if (checkData?.status === "failed") throw new Error(checkData?.error || "A geração falhou");
    if (checkData?.status === "completed" && checkData.result) return checkData.result;
    onProgress?.("running", checkData?.progress);
  }
}

export function useGenerateMjProspects() {
  const { organization } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (onProgress?: (progress: ProspectJobProgress) => void) => {
      if (API_EXTRACTIONS_BLOCKED) throw new Error(API_CREDITS_MESSAGE);
      if (!organization?.id) throw new Error("Organização não encontrada");
      return runProspectJob({ organizationId: organization.id, source: "mj" }, (_status, progress) => {
        if (progress) onProgress?.(progress);
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      toast.success(`${result.total} empresas encontradas • ${result.inserted} novas${result.skipped ? ` • ${result.skipped} já existiam` : ""}`);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao pesquisar empresas no MJ");
    },
  });
}

export function useGenerateProspects() {
  const { organization } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      organizationId: string;
      searchStrings: string[];
      location: string;
      maxResults: number;
      language: string;
      skipClosed: boolean;
      searchMatching?: string;
      placeMinimumStars?: string;
      website?: string;
      scrapePlaceDetailPage?: boolean;
      scrapeTableReservationProvider?: boolean;
      includeWebResults?: boolean;
      scrapeDirectories?: boolean;
      maxQuestions?: number;
      scrapeContacts?: boolean;
      scrapeSocialMediaProfiles?: {
        facebooks: boolean;
        instagrams: boolean;
        youtubes: boolean;
        tiktoks: boolean;
        twitters: boolean;
      };
      maximumLeadsEnrichmentRecords?: number;
      startUrls?: string[];
      onProgress?: (status: string) => void;
    }) => {
      const { onProgress, ...bodyParams } = params;
      return runProspectJob(bodyParams, onProgress);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      toast.success(`${result.total} encontrados • ${result.inserted} novos • ${result.updated} atualizados${result.skipped ? ` • ${result.skipped} ignorados` : ""}`);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao gerar prospects");
    },
  });
}

export function useDistributeProspects() {
  const { organization } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      prospectIds,
      quantity,
      salespersonIds,
    }: DistributeProspectsPayload) => {
      if (!organization?.id) throw new Error("Sem organização ativa.");
      if (prospectIds.length === 0) {
        throw new Error("Selecione pelo menos um prospect para distribuir.");
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new Error("Introduza uma quantidade válida para distribuir.");
      }
      if (quantity > prospectIds.length) {
        throw new Error("A quantidade a distribuir não pode ser superior aos prospects selecionados.");
      }

      // Slice IDs client-side — the SQL overload with p_prospect_ids has no p_quantity param
      const idsToSend = prospectIds.slice(0, quantity);

      const { data, error } = await (supabase as any).rpc("distribute_prospects_round_robin", {
        p_organization_id: organization.id,
        p_prospect_ids: idsToSend,
        p_salesperson_ids: salespersonIds?.length ? salespersonIds : null,
      });

      if (error) throw new Error(mapProspectsError(error));

      const result = Array.isArray(data) ? data[0] : data;
      return {
        distributedCount: result?.distributed_count || 0,
        createdLeadsCount: result?.created_leads_count || 0,
      };
    },
    onSuccess: ({ distributedCount, createdLeadsCount }) => {
      queryClient.invalidateQueries({ queryKey: ["prospects"] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast.success(`${distributedCount} prospects distribuídos • ${createdLeadsCount} leads criadas`);
    },
    onError: (error: Error) => {
      toast.error(mapProspectsError(error));
    },
  });
}
