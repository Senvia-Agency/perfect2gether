import { type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { usePhcContratoDetalhe, usePhcReclamacaoDetalhe } from "@/hooks/useTotalLinkPhc";
import { formatCurrency } from "@/lib/format";
import {
  contratoCycle,
  contratoIdLabels,
  contratoNumber,
  contratoPendingLabels,
  type PhcContrato,
  type PhcReclamacao,
} from "@/lib/total-link/phc";
import { PhcStatusBadge, phcDate } from "./PhcResults";

const money = (value: number | null) => (value === null ? "—" : formatCurrency(value));

function Fields({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="break-words text-foreground">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function LongText({ title, text }: { title: string; text: string | null | undefined }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <div className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/20 p-3 text-sm text-foreground">
        {text?.trim() || <span className="text-muted-foreground">Sem registo.</span>}
      </div>
    </section>
  );
}

function DetailState({ query }: { query: { isPending: boolean; isError: boolean; refetch: () => unknown } }) {
  if (query.isPending) {
    return (
      <div className="space-y-3" role="status" aria-label="A carregar">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="space-y-2" role="alert">
        <p className="text-sm text-muted-foreground">Não foi possível carregar o detalhe.</p>
        <Button variant="outline" onClick={() => query.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }
  return null;
}

const contentClass = "w-full space-y-6 overflow-y-auto sm:max-w-xl";

export function PhcContratoSheet({ contrato, onClose }: { contrato: PhcContrato | null; onClose: () => void }) {
  const detail = usePhcContratoDetalhe(contrato?.u_contratosstamp);

  return (
    <Sheet open={!!contrato} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className={contentClass}>
        {contrato ? (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="pr-6">{contrato.nome || "Sem nome"}</SheetTitle>
              <SheetDescription>
                NIF {contrato.ncont || "—"} · N.º interno {contrato.ninterno ?? "—"}
              </SheetDescription>
            </SheetHeader>
            <Fields
              items={[
                ["Contrato", contratoNumber(contrato)],
                ["Data", phcDate(contrato.datac)],
                ["Estado comercial", contrato.statusc],
                ["Estado BO", <PhcStatusBadge status={contrato.statusb} />],
                ["Data do estado BO", phcDate(contrato.datasb)],
                ["Vendedor", contrato.vendnm],
                ["Tipo", contrato.tipocont],
                ["Segmento", contrato.segmento],
                ["Ciclo", contratoCycle(contrato)],
                ["Prazo (meses)", contrato.prazo ? String(contrato.prazo) : null],
                ["Receita inicial", money(contrato.rinicial)],
                ["Receita final", money(contrato.rfinal)],
                ["Total de receita", money(contrato.totalr)],
                ["ID's", contratoIdLabels(contrato).join(", ")],
                ["Pendente", contratoPendingLabels(contrato).join(", ")],
              ]}
            />
            <DetailState query={detail} />
            {detail.data ? (
              <>
                <Fields
                  items={[
                    ["Portabilidade", detail.data.portab],
                    ["Pedido de portabilidade", detail.data.portped],
                    ["Data da portabilidade", phcDate(detail.data.dataportab)],
                    ["Data da instalação", phcDate(detail.data.datainst)],
                    ["Envio de equipamento", detail.data.envequip],
                    ["Fatura eletrónica", detail.data.felect],
                    ["Responsável BO", detail.data.responsbo],
                  ]}
                />
                <LongText title="Observações comerciais" text={detail.data.obsc} />
                <LongText title="Observações do backoffice" text={detail.data.obsb} />
              </>
            ) : null}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export function PhcReclamacaoSheet({ reclamacao, onClose }: { reclamacao: PhcReclamacao | null; onClose: () => void }) {
  const detail = usePhcReclamacaoDetalhe(reclamacao?.u_reclamclstamp);

  return (
    <Sheet open={!!reclamacao} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className={contentClass}>
        {reclamacao ? (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="pr-6">{reclamacao.nome || "Sem nome"}</SheetTitle>
              <SheetDescription>
                NIF {reclamacao.ncont || "—"} · Reclamação n.º {reclamacao.nreclamcl ?? "—"}
              </SheetDescription>
            </SheetHeader>
            <Fields
              items={[
                ["Estado", <PhcStatusBadge status={reclamacao.status} />],
                ["N.º do processo", reclamacao.nprocess === "0" ? null : reclamacao.nprocess],
                ["Data da reclamação", phcDate(reclamacao.datar)],
                ["Data de fecho", phcDate(reclamacao.datac)],
                ["Assunto", reclamacao.assunto],
                ["Subassunto", reclamacao.subassunto],
                ["Vendedor", reclamacao.vendnm],
                ["Caso de sucesso", detail.data?.csucesso],
              ]}
            />
            <DetailState query={detail} />
            {detail.data ? (
              <>
                <LongText title="Problema" text={detail.data.problema} />
                <LongText title="Resolução" text={detail.data.resolucao} />
              </>
            ) : null}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
