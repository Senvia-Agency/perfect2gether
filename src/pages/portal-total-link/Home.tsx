import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, Loader2 } from "lucide-react";
import { PortalMetricCard } from "@/components/portal-total-link/PortalMetricCard";
import { type MetricView } from "@/components/portal-total-link/portalMetricData";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePhcCurrentCycle, usePhcHomeMetrics } from "@/hooks/useTotalLinkPhc";
import { formatDate } from "@/lib/format";

export default function PortalTotalLinkHomePage() {
  const [searchParams] = useSearchParams();
  const [metricViews, setMetricViews] = useState<Record<string, MetricView>>({});

  const current = usePhcCurrentCycle();
  const selectedCycle = searchParams.get("homeCycle") ?? current.data?.cycle;
  const selectedYear = searchParams.get("homeYear") ?? current.data?.year;
  const metrics = usePhcHomeMetrics(selectedCycle, selectedYear);

  const failed = metrics.isError || current.isError;
  const isRetrying = metrics.isFetching || current.isFetching;

  if (failed) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center" role="alert">
          <AlertCircle className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">Não foi possível carregar os indicadores</p>
          <Button
            variant="outline"
            disabled={isRetrying}
            onClick={() => {
              if (current.isError) current.refetch();
              if (metrics.isError) metrics.refetch();
            }}
          >
            {isRetrying ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (current.isSuccess && !current.data) {
    return (
      <Card>
        <CardContent className="py-16 text-center text-sm text-muted-foreground">
          Sem contratos para mostrar.
        </CardContent>
      </Card>
    );
  }

  if (!metrics.data) {
    return (
      <div className="space-y-4" role="status" aria-label="A carregar">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-72 w-full rounded-[28px]" />
        ))}
      </div>
    );
  }

  const cycleLabel = `Ciclo ${selectedCycle} / ${selectedYear}`;

  return (
    <section className="space-y-4">
      {current.data ? (
        <p className="text-sm text-muted-foreground">
          Dados do PHC CS importados em {formatDate(current.data.importedAt)}.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 xl:gap-5">
        {metrics.data.map((metric) => (
          <PortalMetricCard
            key={metric.title}
            metric={metric}
            currentView={metricViews[metric.title] ?? "global"}
            globalLabel={`${cycleLabel} - Global`}
            teamLabel={`${cycleLabel} - Equipa`}
            onOpenTeamView={() => setMetricViews((views) => ({ ...views, [metric.title]: "team" }))}
            onReturnToGlobal={() => setMetricViews((views) => ({ ...views, [metric.title]: "global" }))}
          />
        ))}
      </div>
    </section>
  );
}
