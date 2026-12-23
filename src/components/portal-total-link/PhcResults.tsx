import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, SearchX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PHC_PAGE_SIZE } from "@/lib/total-link/phc";
import type { PhcPage } from "@/hooks/useTotalLinkPhc";
import type { PortalTotalLinkFiltersState } from "./PortalTotalLinkContext";

export function phcDate(value: string | null | undefined) {
  return value ? formatDate(value.slice(0, 10)) : "—";
}

/** Página atual da lista; volta à primeira quando os filtros mudam. */
export function usePhcPageNumber(filters: PortalTotalLinkFiltersState) {
  const [state, setState] = useState({ filters, page: 0 });
  const page = state.filters === filters ? state.page : 0;
  return [page, (next: number) => setState({ filters, page: next })] as const;
}

const statusStyles: Record<string, string> = {
  Ativo: "border-green-200 bg-green-50 text-green-800",
  Resolvido: "border-green-200 bg-green-50 text-green-800",
  Fechado: "border-slate-200 bg-slate-50 text-slate-700",
  Cancelado: "border-red-200 bg-red-50 text-red-800",
};

export function PhcStatusBadge({ status }: { status: string | null }) {
  return (
    <Badge
      variant="outline"
      className={cn("whitespace-nowrap", (status && statusStyles[status]) || "border-amber-200 bg-amber-50 text-amber-900")}
    >
      {status || "Sem estado"}
    </Badge>
  );
}

export interface PhcColumn<T> {
  header: string;
  className?: string;
  cell: (row: T) => ReactNode;
}

interface PhcResultsProps<T> {
  query: UseQueryResult<PhcPage<T>>;
  noun: { singular: string; plural: string };
  columns: PhcColumn<T>[];
  /** Conteúdo da primeira coluna: é o botão que abre o detalhe. */
  title: (row: T) => { name: string; detail: string };
  rowKey: (row: T) => string;
  onOpen: (row: T) => void;
  page: number;
  onPageChange: (page: number) => void;
}

function Message({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-muted/30 text-muted-foreground">
        {icon}
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {action}
    </div>
  );
}

export function PhcResults<T>({
  query,
  noun,
  columns,
  title,
  rowKey,
  onOpen,
  page,
  onPageChange,
}: PhcResultsProps<T>) {
  const { data, isPending, isError, isFetching, refetch } = query;

  if (isPending) {
    return (
      <Card>
        <CardContent className="space-y-3 pt-6" role="status" aria-label="A carregar">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-11 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="pt-6" role="alert">
          <Message
            icon={<AlertCircle className="h-5 w-5" />}
            title="Não foi possível carregar os dados"
            text="Verifique a ligação e tente novamente."
            action={
              <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
                {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Tentar novamente
              </Button>
            }
          />
        </CardContent>
      </Card>
    );
  }

  const { rows, total } = data;
  if (total === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Message
            icon={<SearchX className="h-5 w-5" />}
            title="Sem resultados"
            text="Altere ou limpe os filtros para ver mais registos."
          />
        </CardContent>
      </Card>
    );
  }

  const pageCount = Math.ceil(total / PHC_PAGE_SIZE);
  const first = page * PHC_PAGE_SIZE + 1;

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          <span>
            {total.toLocaleString("pt-PT")} {total === 1 ? noun.singular : noun.plural}
          </span>
          {isFetching ? <Loader2 className="h-4 w-4 animate-spin" aria-label="A atualizar" /> : null}
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                {columns.map((column) => (
                  <TableHead key={column.header} className={column.className}>
                    {column.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const { name, detail } = title(row);
                return (
                  <TableRow key={rowKey(row)} className="cursor-pointer" onClick={() => onOpen(row)}>
                    <TableCell className="min-w-[180px]">
                      <button
                        type="button"
                        className="rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpen(row);
                        }}
                      >
                        <span className="block font-medium text-foreground">{name}</span>
                        <span className="block text-xs text-muted-foreground">{detail}</span>
                      </button>
                    </TableCell>
                    {columns.map((column) => (
                      <TableCell key={column.header} className={column.className}>
                        {column.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {pageCount > 1 ? (
          <nav className="flex items-center justify-between gap-2 border-t border-border pt-4" aria-label="Páginas">
            <Button variant="outline" onClick={() => onPageChange(page - 1)} disabled={page === 0 || isFetching}>
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Anterior</span>
              <span className="sr-only sm:hidden">Página anterior</span>
            </Button>
            <span className="text-center text-sm text-muted-foreground">
              {first.toLocaleString("pt-PT")} a {(first + rows.length - 1).toLocaleString("pt-PT")} de{" "}
              {total.toLocaleString("pt-PT")}
            </span>
            <Button
              variant="outline"
              onClick={() => onPageChange(page + 1)}
              disabled={page + 1 >= pageCount || isFetching}
            >
              <span className="hidden sm:inline">Seguinte</span>
              <span className="sr-only sm:hidden">Página seguinte</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </nav>
        ) : null}
      </CardContent>
    </Card>
  );
}
