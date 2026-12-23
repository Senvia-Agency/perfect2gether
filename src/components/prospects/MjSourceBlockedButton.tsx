import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { formatProspectDate } from '@/lib/prospects/dates';

type Props = { readonly lastPublication: string | null; readonly onImport: () => void };

export function MjSourceBlockedButton({ lastPublication, onImport }: Props) {
  const [open, setOpen] = useState(false);
  return <>
    <Button type="button" variant="outline" onClick={() => setOpen(true)}>
      <Sparkles className="mr-2 h-4 w-4" />Publicações MJ
    </Button>
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Pesquisa no MJ em pausa</AlertDialogTitle>
          <AlertDialogDescription>
            O site do Ministério da Justiça deixou de aceitar pesquisas automáticas. A pesquisa volta quando houver autorização.
            {lastPublication && ` As últimas publicações recebidas são de ${formatProspectDate(lastPublication)}.`}
            {' '}Entretanto, pode importar empresas por ficheiro. As exportações continuam a funcionar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Fechar</AlertDialogCancel>
          <AlertDialogAction onClick={onImport}>Importar ficheiro</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
