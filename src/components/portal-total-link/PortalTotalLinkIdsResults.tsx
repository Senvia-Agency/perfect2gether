import { Badge } from "@/components/ui/badge";
import { contratoCycle, contratoIdLabels, contratoNumber, type PhcContrato } from "@/lib/total-link/phc";
import { PhcContratosList } from "./PhcContratosList";
import { PhcStatusBadge, phcDate, type PhcColumn } from "./PhcResults";

const columns: PhcColumn<PhcContrato>[] = [
  {
    header: "Identificador",
    cell: (row) => (
      <div className="flex flex-wrap gap-1">
        {contratoIdLabels(row).map((label) => (
          <Badge key={label} variant="secondary" className="whitespace-nowrap">
            {label}
          </Badge>
        ))}
      </div>
    ),
  },
  { header: "Contrato", cell: contratoNumber },
  { header: "Data", cell: (row) => phcDate(row.datac) },
  { header: "Vendedor", cell: (row) => row.vendnm || "—" },
  { header: "Ciclo", className: "whitespace-nowrap", cell: contratoCycle },
  { header: "Estado BO", cell: (row) => <PhcStatusBadge status={row.statusb} /> },
];

export function PortalTotalLinkIdsResults() {
  return <PhcContratosList scope="ids" columns={columns} />;
}
