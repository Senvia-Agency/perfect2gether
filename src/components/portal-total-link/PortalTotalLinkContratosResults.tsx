import { contratoCycle, contratoNumber, type PhcContrato } from "@/lib/total-link/phc";
import { formatCurrency } from "@/lib/format";
import { PhcContratosList } from "./PhcContratosList";
import { PhcStatusBadge, phcDate, type PhcColumn } from "./PhcResults";

const columns: PhcColumn<PhcContrato>[] = [
  { header: "Contrato", cell: contratoNumber },
  { header: "Data", cell: (row) => phcDate(row.datac) },
  { header: "Vendedor", cell: (row) => row.vendnm || "—" },
  { header: "Ciclo", className: "whitespace-nowrap", cell: contratoCycle },
  {
    header: "Total de receita",
    className: "text-right whitespace-nowrap",
    cell: (row) => (row.totalr === null ? "—" : formatCurrency(row.totalr)),
  },
  { header: "Estado Comercial", cell: (row) => row.statusc || "—" },
  { header: "Estado BO", cell: (row) => <PhcStatusBadge status={row.statusb} /> },
];

export function PortalTotalLinkContratosResults() {
  return <PhcContratosList scope="contratos" columns={columns} />;
}
