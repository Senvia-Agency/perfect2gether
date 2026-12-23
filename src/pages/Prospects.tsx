import { ApiCreditsButton } from '@/components/ApiCreditsButton';
import { API_EXTRACTIONS_BLOCKED } from '@/lib/api-extraction-credits';
import { useProspectCompanyFilters } from '@/hooks/useProspectCompanyFilters';
import { ProspectCompanyFilters } from '@/components/prospects/ProspectCompanyFilters';
import { useProspectSort } from '@/hooks/useProspectSort';
import { ProspectSortHead } from '@/components/prospects/ProspectSortHead';
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";
import { useGenerateMjProspects, useProspects, useProspectSalespeople, type ProspectJobProgress as ProspectJobProgression } from "@/hooks/useProspects";
import { ProspectJobProgress } from "@/components/prospects/ProspectJobProgress";
import { MjCompanyPopover } from "@/components/prospects/MjCompanyPopover";
import { mjLocation, readMjCompanyData } from "@/lib/prospects/mj-metadata";
import { MJ_SOURCE_BLOCKED } from "@/lib/prospects/mj-source";
import { MjSourceBlockedButton } from "@/components/prospects/MjSourceBlockedButton";
import { useModules } from "@/hooks/useModules";
import { usePermissions } from "@/hooks/usePermissions";
import { useTeamScopedMembers } from "@/hooks/useTeamFilter";
import { mapProspectsForExport, exportToCsv, exportToExcel } from "@/lib/export";
import { ProspectDateFilters } from '@/components/prospects/ProspectDateFilters';
import { formatProspectDate, matchesProspectDateRange, prospectImportDate, prospectOpeningDate, type ProspectDateRange } from '@/lib/prospects/dates';
import { normalizeString } from "@/lib/utils";
import { isPerfect2GetherOrg } from "@/lib/perfect2gether";
import { ImportProspectsDialog } from "@/components/prospects/ImportProspectsDialog";
import { DistributeProspectsDialog } from "@/components/prospects/DistributeProspectsDialog";
import { GenerateProspectsDialog } from "@/components/prospects/GenerateProspectsDialog";
import { Download, Loader2, Search, Upload, Users, Sparkles, Facebook, Instagram, Twitter, Youtube, Globe } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const PROSPECTS_PER_PAGE = 100;
const MJ_INITIAL_PROGRESS: ProspectJobProgression = { percent: 2, label: "A iniciar o extrator…" };

const formatAssignedLabel = (name?: string | null) => name || "Não atribuído";
const formatContact = (prospect: { contact_name: string | null; phone: string | null; email: string | null }) =>
  [prospect.contact_name, prospect.phone || prospect.email].filter(Boolean).join(" · ") || "—";
const isProspectEligibleForDistribution = (prospect: { assigned_to: string | null; converted_to_lead: boolean }) =>
  !prospect.assigned_to && !prospect.converted_to_lead;

const socialIcons = [
  { key: "facebook", icon: Facebook, label: "Facebook" },
  { key: "instagram", icon: Instagram, label: "Instagram" },
  { key: "twitter", icon: Twitter, label: "X/Twitter" },
  { key: "youtube", icon: Youtube, label: "YouTube" },
  { key: "tiktok", icon: Globe, label: "TikTok" },
] as const;

const SocialMediaLinks = ({ metadata }: { metadata: Record<string, unknown> | null }) => {
  if (!metadata) return <span className="text-muted-foreground">—</span>;
  const links = socialIcons.filter(({ key }) => metadata[key]);
  if (links.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex items-center gap-1.5">
      {links.map(({ key, icon: Icon, label }) => (
        <a
          key={key}
          href={metadata[key] as string}
          target="_blank"
          rel="noopener noreferrer"
          title={label}
          className="text-muted-foreground transition-colors hover:text-primary"
        >
          <Icon className="h-4 w-4" />
        </a>
      ))}
    </div>
  );
};

export default function Prospects() {
  const { organization, user } = useAuth();
  const { modules } = useModules();
  const { can } = usePermissions();
  const canImportProspects = can('prospects', 'import_export', 'import');
  const canExportProspects = can('prospects', 'import_export', 'export');
  const canDistributeProspects = can('prospects', 'list', 'assign');
  const canGenerateProspects = can('prospects', 'generate', 'manage');
  const { data: prospects = [], isLoading } = useProspects();
  const { data: salespeople = [], isLoading: salespeopleLoading } = useProspectSalespeople();
  // Filtro por comercial: só admin / líder de equipa; líder vê apenas a sua equipa.
  const { members: scopedSalespeople, canFilterByTeam, allOptionLabel } = useTeamScopedMembers(salespeople);
  const [searchQuery, setSearchQuery] = useState("");
  const [salespersonFilter, setSalespersonFilter] = useState("all");
  const [importedDates, setImportedDates] = useState<ProspectDateRange>({ from: '', to: '' });
  const [openingDates, setOpeningDates] = useState<ProspectDateRange>({ from: '', to: '' });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [isDistributeOpen, setIsDistributeOpen] = useState(false);
  const isP2G = isPerfect2GetherOrg(organization?.id);
  const companyFilters = useProspectCompanyFilters(prospects);
  const companyFilteredProspects = isP2G ? companyFilters.filtered : prospects;
  const generateMj = useGenerateMjProspects();
  const [mjProgress, setMjProgress] = useState<ProspectJobProgression>(MJ_INITIAL_PROGRESS);
  const salespersonMap = useMemo(
    () => new Map(salespeople.map((salesperson) => [salesperson.user_id, salesperson.full_name])),
    [salespeople]
  );
  const matchingProspects = useMemo(() => {
    return companyFilteredProspects.filter((prospect) => {
      const query = normalizeString(searchQuery);
      const matchesSearch =
        !query ||
        normalizeString(prospect.company_name).includes(query) ||
        normalizeString(prospect.nif || "").includes(query) ||
        normalizeString(prospect.cpe || "").includes(query) ||
        normalizeString(prospect.email || "").includes(query) ||
        normalizeString(prospect.phone || "").includes(query);

      const matchesSalesperson =
        salespersonFilter === "all" ||
        (salespersonFilter === "unassigned" && !prospect.assigned_to) ||
        prospect.assigned_to === salespersonFilter;

      const matchesImported = matchesProspectDateRange(prospectImportDate(prospect.imported_at), importedDates);
      const matchesOpening = matchesProspectDateRange(prospectOpeningDate(prospect).date, openingDates);

      return matchesSearch && matchesSalesperson && matchesImported && matchesOpening;
    });
  }, [importedDates, openingDates, companyFilteredProspects, salespersonFilter, searchQuery]);

  const activeFilters = [
    searchQuery.trim() && "pesquisa",
    salespersonFilter !== "all" && "comercial",
    isP2G && companyFilters.district.length > 0 && "distrito",
    isP2G && companyFilters.municipality.length > 0 && "concelho",
    isP2G && companyFilters.cae && "CAE",
    (importedDates.from || importedDates.to) && "data de importação",
    (openingDates.from || openingDates.to) && "data de abertura",
  ].filter(Boolean).join(", ");
  const clearAllFilters = () => {
    setSearchQuery("");
    setSalespersonFilter("all");
    setImportedDates({ from: "", to: "" });
    setOpeningDates({ from: "", to: "" });
    companyFilters.clear();
  };
  const lastMjPublication = useMemo(
    () => prospects.reduce<string | null>((last, prospect) => {
      const date = readMjCompanyData(prospect.metadata)?.publicationDate ?? null;
      return date && (!last || date > last) ? date : last;
    }, null),
    [prospects]
  );

  const { sort, toggle: toggleSort, sorted: filteredProspects } = useProspectSort(matchingProspects, salespersonMap, user?.id, organization?.id);

  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(filteredProspects.length / PROSPECTS_PER_PAGE));
  const currentPage = Math.min(page, pageCount - 1);
  const pageProspects = useMemo(
    () => filteredProspects.slice(currentPage * PROSPECTS_PER_PAGE, (currentPage + 1) * PROSPECTS_PER_PAGE),
    [filteredProspects, currentPage]
  );

  const eligibleFilteredProspects = useMemo(
    () => filteredProspects.filter(isProspectEligibleForDistribution),
    [filteredProspects]
  );
  const eligibleFilteredIds = useMemo(
    () => eligibleFilteredProspects.map((prospect) => prospect.id),
    [eligibleFilteredProspects]
  );
  const selectedEligibleIds = useMemo(
    () => selectedIds.filter((id) => eligibleFilteredIds.includes(id)),
    [eligibleFilteredIds, selectedIds]
  );
  const allEligibleFilteredSelected = eligibleFilteredIds.length > 0 && selectedEligibleIds.length === eligibleFilteredIds.length;

  useEffect(() => {
    setSelectedIds([]);
  }, [searchQuery, salespersonFilter, importedDates, openingDates, companyFilters.district, companyFilters.municipality, companyFilters.cae]);

  useEffect(() => {
    setPage(0);
  }, [searchQuery, salespersonFilter, importedDates, openingDates, companyFilters.district, companyFilters.municipality, companyFilters.cae, sort]);

  const totals = useMemo(() => {
    const assigned = prospects.filter((prospect) => !!prospect.assigned_to).length;
    const remaining = prospects.filter((prospect) => !prospect.assigned_to && !prospect.converted_to_lead).length;

    return {
      total: prospects.length,
      assigned,
      remaining,
    };
  }, [prospects]);

  const handleToggleProspect = (prospectId: string, checked: boolean) => {
    setSelectedIds((current) => {
      if (checked) {
        return current.includes(prospectId) ? current : [...current, prospectId];
      }

      return current.filter((id) => id !== prospectId);
    });
  };

  const handleToggleAllEligible = (checked: boolean) => {
    setSelectedIds((current) => {
      if (!checked) {
        return current.filter((id) => !eligibleFilteredIds.includes(id));
      }

      return Array.from(new Set([...current, ...eligibleFilteredIds]));
    });
  };

  const warnNothingToExport = () => {
    if (filteredProspects.length > 0) return false;
    if (activeFilters) {
      toast.warning("Nada para exportar com estes filtros", {
        description: `Filtros ativos: ${activeFilters}.`,
        action: { label: "Limpar filtros", onClick: clearAllFilters },
      });
    } else {
      toast.warning("Ainda não existem prospects para exportar");
    }
    return true;
  };

  const handleExportCsv = () => {
    if (warnNothingToExport()) return;
    exportToCsv(mapProspectsForExport(filteredProspects, salespersonMap), `prospects_${format(new Date(), "yyyy-MM-dd")}`);
    toast.success(`${filteredProspects.length} prospects exportados para CSV`);
  };

  const handleExportExcel = () => {
    if (warnNothingToExport()) return;
    exportToExcel(mapProspectsForExport(filteredProspects, salespersonMap), `prospects_${format(new Date(), "yyyy-MM-dd")}`);
    toast.success(`${filteredProspects.length} prospects exportados para Excel`);
  };

  if (!modules.prospects) {
    return (
      <div className="space-y-6 p-4 pb-24 md:p-6 md:pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Prospects</h1>
          <p className="text-muted-foreground">Ative o módulo Prospects nas Definições → Módulos para utilizar esta funcionalidade.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6 p-4 pb-24 md:p-6 md:pb-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Prospects</h1>
          <p className="text-muted-foreground">
            Importe prospects, distribua só pelos comerciais e converta automaticamente em leads.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">{totals.total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Atribuídos</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">{totals.assigned}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Restantes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">{totals.remaining}</p>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          {isP2G ? (
            canImportProspects && (
              <>
                <Button variant="outline" onClick={() => setIsImportOpen(true)}>
                  <Upload className="mr-2 h-4 w-4" />
                  Importar
                </Button>
                {MJ_SOURCE_BLOCKED ? (
                  <MjSourceBlockedButton lastPublication={lastMjPublication} onImport={() => setIsImportOpen(true)} />
                ) : API_EXTRACTIONS_BLOCKED ? (
                  <ApiCreditsButton>
                    <Sparkles className="mr-2 h-4 w-4" />Publicações MJ
                  </ApiCreditsButton>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setMjProgress(MJ_INITIAL_PROGRESS);
                      generateMj.mutate(setMjProgress);
                    }}
                    disabled={generateMj.isPending}
                    title="Publicações comerciais de ontem em publicacoes.mj.pt, em todos os distritos. Corre também automaticamente todos os dias às 06:00."
                  >
                    {generateMj.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                    {generateMj.isPending ? "A pesquisar no MJ…" : "Publicações MJ"}
                  </Button>
                )}
              </>
            )
          ) : (
            canGenerateProspects && (
              <Button variant="outline" onClick={() => setIsGenerateOpen(true)}>
                <Sparkles className="mr-2 h-4 w-4" />
                Gerar Prospects
              </Button>
            )
          )}
          {canExportProspects && (
            <>
              <Button variant="outline" onClick={handleExportCsv} disabled={isLoading}>
                <Download className="mr-2 h-4 w-4" />
                CSV
              </Button>
              <Button variant="outline" onClick={handleExportExcel} disabled={isLoading}>
                <Download className="mr-2 h-4 w-4" />
                Excel
              </Button>
            </>
          )}
        </div>

        {generateMj.isPending && (
          <ProspectJobProgress
            title="A pesquisar publicações do MJ (todos os distritos)"
            progress={mjProgress}
            hint="Costuma demorar 15 a 25 minutos. Pode fechar esta página: a importação termina sozinha e os prospects aparecem aqui."
          />
        )}

        <Card>
          <CardContent className="space-y-4 p-4 md:p-6">
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Pesquisar empresa, NIF, CPE, email ou telefone"
                  className="pl-9"
                />
              </div>

              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                {canFilterByTeam && (
                  <Select value={salespersonFilter} onValueChange={setSalespersonFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filtrar por comercial" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{allOptionLabel}</SelectItem>
                      <SelectItem value="unassigned">Não atribuídos</SelectItem>
                      {scopedSalespeople.map((salesperson) => (
                        <SelectItem key={salesperson.user_id} value={salesperson.user_id}>
                          {salesperson.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {canDistributeProspects && (
                  <Button
                    onClick={() => setIsDistributeOpen(true)}
                    disabled={selectedEligibleIds.length === 0 || salespeople.length === 0}
                    className="w-full md:w-auto"
                  >
                    <Users className="mr-2 h-4 w-4" />
                    Distribuir leads{selectedEligibleIds.length ? ` (${selectedEligibleIds.length})` : ""}
                  </Button>
                )}
              </div>
              {isP2G && <ProspectCompanyFilters filters={companyFilters} />}
              <ProspectDateFilters imported={importedDates} opening={openingDates} onImportedChange={setImportedDates} onOpeningChange={setOpeningDates} />
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {(isLoading || salespeopleLoading) ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{filteredProspects.length} resultados</span>
              {eligibleFilteredIds.length > 0 ? <span>• {selectedEligibleIds.length} selecionados</span> : null}
            </div>

            <div className="space-y-3 md:hidden">
              {eligibleFilteredIds.length > 0 ? (
                <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
                  <Checkbox
                    checked={allEligibleFilteredSelected}
                    onCheckedChange={(checked) => handleToggleAllEligible(checked === true)}
                    aria-label="Selecionar todos os prospects elegíveis filtrados"
                  />
                  <div>
                    <p className="text-sm font-medium">Selecionar todos os elegíveis</p>
                    <p className="text-xs text-muted-foreground">{eligibleFilteredIds.length} disponíveis nesta vista</p>
                  </div>
                </div>
              ) : null}

              {pageProspects.map((prospect) => {
                const isEligible = isProspectEligibleForDistribution(prospect);
                const isSelected = selectedIds.includes(prospect.id);
                const mobileMjData = readMjCompanyData(prospect.metadata);
                const opening = prospectOpeningDate(prospect);

                return (
                  <Card key={prospect.id} className="border-border/70">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={isSelected}
                            disabled={!isEligible}
                            onCheckedChange={(checked) => handleToggleProspect(prospect.id, checked === true)}
                            aria-label={`Selecionar prospect ${prospect.company_name}`}
                          />
                          <div>
                            <p className="font-medium">{prospect.company_name}</p>
                            <p className="text-sm text-muted-foreground">{isP2G ? (prospect.nif || "Sem NIF") : (prospect.segment || "Sem categoria")}</p>
                          </div>
                        </div>
                        <Badge variant={prospect.converted_to_lead ? "default" : "secondary"}>
                          {prospect.converted_to_lead ? "Convertido" : prospect.assigned_to ? "Atribuído" : "Por distribuir"}
                        </Badge>
                      </div>
                      <div className="grid gap-2 text-sm text-muted-foreground">
                        
                        {!isP2G && <p><span className="font-medium text-foreground">Segmento:</span> {prospect.segment || "—"}</p>}
                        <p><span className="font-medium text-foreground">Importação:</span> {formatProspectDate(prospectImportDate(prospect.imported_at))}</p>
                        <p><span className="font-medium text-foreground">Abertura:</span> {formatProspectDate(opening.date)}{opening.date && opening.publication && <span className="text-xs"> · publicação MJ</span>}</p>
                        
                        {!isP2G && <p><span className="font-medium text-foreground">Morada:</span> {typeof prospect.metadata?.address === "string" ? prospect.metadata.address : "—"}</p>}
                        {!isP2G && (
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">Redes Sociais:</span>
                            <SocialMediaLinks metadata={prospect.metadata} />
                          </div>
                        )}
                        <p><span className="font-medium text-foreground">Comercial:</span> {formatAssignedLabel(salespersonMap.get(prospect.assigned_to || ""))}</p>
                        <p><span className="font-medium text-foreground">Contacto:</span> {formatContact(prospect)}</p>
                        {mobileMjData && (
                          <div className="flex items-center justify-between gap-2">
                            <p><span className="font-medium text-foreground">Local:</span> {mjLocation(mobileMjData) || "—"}</p>
                            <MjCompanyPopover companyName={prospect.company_name} nif={prospect.nif} data={mobileMjData} />
                          </div>
                        )}
                        {!isEligible ? (
                          <p className="text-xs text-muted-foreground">Este prospect já foi atribuído ou convertido.</p>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <Checkbox
                        checked={allEligibleFilteredSelected}
                        disabled={eligibleFilteredIds.length === 0}
                        onCheckedChange={(checked) => handleToggleAllEligible(checked === true)}
                        aria-label="Selecionar todos os prospects elegíveis filtrados"
                      />
                    </TableHead>
                    <ProspectSortHead label="Empresa" field="company" sort={sort} onSort={toggleSort} />
                    {isP2G && <ProspectSortHead label="NIF" field="nif" sort={sort} onSort={toggleSort} />}
                    {isP2G && <ProspectSortHead label="Concelho / Distrito" field="location" sort={sort} onSort={toggleSort} />}
                    
                    {!isP2G && <ProspectSortHead label="Segmento" field="segment" sort={sort} onSort={toggleSort} />}
                    <ProspectSortHead label="Data de importação" field="imported" sort={sort} onSort={toggleSort} />
                    <ProspectSortHead label="Data de abertura" field="opening" sort={sort} onSort={toggleSort} />
                    <ProspectSortHead label="Contacto" field="contact" sort={sort} onSort={toggleSort} />
                    
                    {!isP2G && <TableHead>Website</TableHead>}
                    {!isP2G && <TableHead>Morada</TableHead>}
                    {!isP2G && <TableHead>Redes Sociais</TableHead>}
                    <ProspectSortHead label="Comercial" field="salesperson" sort={sort} onSort={toggleSort} />
                    <ProspectSortHead label="Estado" field="status" sort={sort} onSort={toggleSort} />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageProspects.map((prospect) => {
                    const isEligible = isProspectEligibleForDistribution(prospect);
                    const isSelected = selectedIds.includes(prospect.id);
                    const mjData = readMjCompanyData(prospect.metadata);
                    const website = typeof prospect.metadata?.website === "string" ? prospect.metadata.website : "";
                    const opening = prospectOpeningDate(prospect);

                    return (
                      <TableRow key={prospect.id} data-state={isSelected ? "selected" : undefined}>
                        <TableCell>
                          <Checkbox
                            checked={isSelected}
                            disabled={!isEligible}
                            onCheckedChange={(checked) => handleToggleProspect(prospect.id, checked === true)}
                            aria-label={`Selecionar prospect ${prospect.company_name}`}
                          />
                        </TableCell>
                        <TableCell className="font-medium">
                          <div className="flex items-center justify-between gap-2">
                            <span>{prospect.company_name}</span>
                            {mjData && <MjCompanyPopover companyName={prospect.company_name} nif={prospect.nif} data={mjData} />}
                          </div>
                        </TableCell>
                        {isP2G && <TableCell>{prospect.nif || "—"}</TableCell>}
                        {isP2G && <TableCell className="max-w-[200px] truncate">{mjData ? (mjLocation(mjData) || "—") : "—"}</TableCell>}
                        
                        {!isP2G && <TableCell>{prospect.segment || "—"}</TableCell>}
                        <TableCell className="whitespace-nowrap tabular-nums">{formatProspectDate(prospectImportDate(prospect.imported_at))}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{formatProspectDate(opening.date)}{opening.date && opening.publication && <span className="block text-xs text-muted-foreground">publicação MJ</span>}</TableCell>
                        <TableCell>{formatContact(prospect)}</TableCell>
                        
                        {!isP2G && (
                          <TableCell className="max-w-[180px] truncate">
                            {website ? (
                              <a
                                href={website.startsWith("http") ? website : `https://${website}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary hover:underline"
                              >
                                {website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                              </a>
                            ) : "—"}
                          </TableCell>
                        )}
                        {!isP2G && <TableCell className="max-w-[200px] truncate">{typeof prospect.metadata?.address === "string" ? prospect.metadata.address : "—"}</TableCell>}
                        {!isP2G && <TableCell><SocialMediaLinks metadata={prospect.metadata} /></TableCell>}
                        <TableCell>{formatAssignedLabel(salespersonMap.get(prospect.assigned_to || ""))}</TableCell>
                        <TableCell>
                          <Badge variant={prospect.converted_to_lead ? "default" : "secondary"}>
                            {prospect.converted_to_lead ? "Convertido" : prospect.assigned_to ? "Atribuído" : "Por distribuir"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {pageCount > 1 ? (
              <nav className="flex items-center justify-between gap-3" aria-label="Páginas de prospects">
                <Button variant="outline" size="sm" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
                  Anterior
                </Button>
                <span className="text-center text-sm text-muted-foreground" aria-live="polite">
                  Página {currentPage + 1} de {pageCount}
                </span>
                <Button variant="outline" size="sm" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>
                  Seguinte
                </Button>
              </nav>
            ) : null}

            {!isLoading && filteredProspects.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                {activeFilters ? (
                  <>
                    <p>Nenhum prospect corresponde aos filtros ativos: {activeFilters}.</p>
                    <Button type="button" variant="outline" size="sm" onClick={clearAllFilters}>Limpar filtros</Button>
                  </>
                ) : (
                  <p>Ainda não existem prospects.</p>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {isP2G && <ImportProspectsDialog open={isImportOpen} onOpenChange={setIsImportOpen} />}
      {!isP2G && organization?.id && (
        <GenerateProspectsDialog open={isGenerateOpen} onOpenChange={setIsGenerateOpen} organizationId={organization.id} />
      )}
      <DistributeProspectsDialog
        open={isDistributeOpen}
        onOpenChange={setIsDistributeOpen}
        selectedCount={selectedEligibleIds.length}
        selectedIds={selectedEligibleIds}
        salespeople={salespeople}
        onDistributed={() => setSelectedIds([])}
      />
    </>
  );
}
