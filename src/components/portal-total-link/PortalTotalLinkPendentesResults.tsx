import { Badge } from "@/components/ui/badge";
import { contratoNumber, contratoPendingLabels, type PhcContrato } from "@/lib/total-link/phc";
import { PhcContratosList } from "./PhcContratosList";
import { PhcStatusBadge, phcDate, type PhcColumn } from "./PhcResults";

const columns: PhcColumn<PhcContrato>[] = [
  { header: "Vendedor", cell: (row) => row.vendnm || "—" },
  { header: "Contrato", cell: contratoNumber },
  {
    header: "Pendente",
    cell: (row) => (
      <div className="flex flex-wrap gap-1">
        {contratoPendingLabels(row).map((label) => (
          <Badge key={label} variant="secondary" className="whitespace-nowrap">
            {label}
          </Badge>
        ))}
      </div>
    ),
  },
  { header: "Estado BO", cell: (row) => <PhcStatusBadge status={row.statusb} /> },
  { header: "Data", cell: (row) => phcDate(row.datac) },
  { header: "Última atualização", cell: (row) => phcDate(row.usrdata) },
];

export function PortalTotalLinkPendentesResults() {
  return <PhcContratosList scope="pendentes" columns={columns} />;
}
