import { useState } from "react";
import { Search, User, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fetchPhcClienteByNif, type PhcClienteResumo } from "@/hooks/useTotalLinkPhc";

interface PortalTotalLinkReclamacaoAddDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PortalTotalLinkReclamacaoAddDialog({
  open,
  onOpenChange,
}: PortalTotalLinkReclamacaoAddDialogProps) {
  const [nif, setNif] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [client, setClient] = useState<PhcClienteResumo | null>(null);

  const handleSearch = async () => {
    if (!nif.trim()) return;
    setIsSearching(true);
    setHasSearched(false);
    setSearchFailed(false);
    try {
      setClient(await fetchPhcClienteByNif(nif.replace(/[\s.-]/g, "")));
      setHasSearched(true);
    } catch {
      setSearchFailed(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleOpenChange = (value: boolean) => {
    if (!value) {
      setNif("");
      setIsSearching(false);
      setHasSearched(false);
      setSearchFailed(false);
      setClient(null);
    }
    onOpenChange(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent variant="fullScreen">
        <DialogHeader>
          <DialogTitle>Adicionar Reclamação</DialogTitle>
          <DialogDescription>
            Indique o NIF do cliente e verifique se o mesmo já existe ou se será necessário criar.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          <div className="flex gap-2">
            <Input
              placeholder="Introduza o NIF"
              value={nif}
              onChange={(e) => {
                setNif(e.target.value);
                setHasSearched(false);
                setSearchFailed(false);
              }}
              disabled={isSearching}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <Button
              onClick={handleSearch}
              disabled={!nif.trim() || isSearching}
              className="shrink-0"
            >
              {isSearching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Pesquisar
            </Button>
          </div>

          {searchFailed && (
            <p className="text-sm text-destructive" role="alert">
              Não foi possível pesquisar o cliente. Tente novamente.
            </p>
          )}

          {hasSearched && client && (
            <Card>
              <CardContent className="space-y-4 pt-6">
                <div>
                  <p className="font-medium text-foreground">{client.nome || "Sem nome"}</p>
                  <p className="text-sm text-muted-foreground">NIF {client.nif}</p>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Email</dt>
                    <dd className="break-words">{client.email || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Telefone</dt>
                    <dd>{client.telefone || "—"}</dd>
                  </div>
                </dl>
                <p className="border-t border-border pt-4 text-sm text-muted-foreground">
                  O registo de reclamações pelo portal ainda não está ativo: registe a reclamação no PHC CS.
                </p>
              </CardContent>
            </Card>
          )}

          {hasSearched && !client && (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-3 py-12">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-border bg-muted/30">
                  <User className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-foreground">Nenhum cliente encontrado</p>
                  <p className="text-xs text-muted-foreground">
                    Verifique o NIF e tente novamente.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
