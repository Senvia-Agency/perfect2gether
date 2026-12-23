import { useState } from "react";
import { useDebouncedFilters, usePhcReclamacoes } from "@/hooks/useTotalLinkPhc";
import type { PhcReclamacao } from "@/lib/total-link/phc";
import { usePortalTotalLinkFilters } from "./PortalTotalLinkContext";
import { PhcReclamacaoSheet } from "./PhcDetailSheets";
import { PhcResults, PhcStatusBadge, phcDate, usePhcPageNumber, type PhcColumn } from "./PhcResults";

const columns: PhcColumn<PhcReclamacao>[] = [
  { header: "Data", cell: (row) => phcDate(row.datar) },
  { header: "Assunto", cell: (row) => row.assunto || "—" },
  { header: "Vendedor", cell: (row) => row.vendnm || "—" },
  { header: "Fecho", cell: (row) => phcDate(row.datac) },
  { header: "Estado", cell: (row) => <PhcStatusBadge status={row.status} /> },
];

export function PortalTotalLinkReclamacoesResults() {
  const filters = useDebouncedFilters(usePortalTotalLinkFilters().filters);
  const [page, setPage] = usePhcPageNumber(filters);
  const [selected, setSelected] = useState<PhcReclamacao | null>(null);
  const query = usePhcReclamacoes(filters, page);

  return (
    <>
      <PhcResults
        query={query}
        noun={{ singular: "reclamação", plural: "reclamações" }}
        columns={columns}
        title={(row) => ({ name: row.nome || "Sem nome", detail: `NIF ${row.ncont || "—"}` })}
        rowKey={(row) => row.u_reclamclstamp}
        onOpen={(row) => setSelected(row)}
        page={page}
        onPageChange={setPage}
      />
      <PhcReclamacaoSheet reclamacao={selected} onClose={() => setSelected(null)} />
    </>
  );
}
