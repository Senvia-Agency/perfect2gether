import { useState } from "react";
import { useDebouncedFilters, usePhcContratos } from "@/hooks/useTotalLinkPhc";
import type { PhcContrato, PhcContratoScope } from "@/lib/total-link/phc";
import { usePortalTotalLinkFilters } from "./PortalTotalLinkContext";
import { PhcContratoSheet } from "./PhcDetailSheets";
import { PhcResults, usePhcPageNumber, type PhcColumn } from "./PhcResults";

interface PhcContratosListProps {
  scope: PhcContratoScope;
  columns: PhcColumn<PhcContrato>[];
}

export function PhcContratosList({ scope, columns }: PhcContratosListProps) {
  const filters = useDebouncedFilters(usePortalTotalLinkFilters().filters);
  const [page, setPage] = usePhcPageNumber(filters);
  const [selected, setSelected] = useState<PhcContrato | null>(null);
  const query = usePhcContratos(scope, filters, page);

  return (
    <>
      <PhcResults
        query={query}
        noun={{ singular: "contrato", plural: "contratos" }}
        columns={columns}
        title={(row) => ({ name: row.nome || "Sem nome", detail: `NIF ${row.ncont || "—"}` })}
        rowKey={(row) => row.u_contratosstamp}
        onOpen={(row) => setSelected(row)}
        page={page}
        onPageChange={setPage}
      />
      <PhcContratoSheet contrato={selected} onClose={() => setSelected(null)} />
    </>
  );
}
