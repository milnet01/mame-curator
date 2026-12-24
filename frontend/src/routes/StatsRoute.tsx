import { LoadingStatus } from "@/components/layout/LoadingStatus";
import { RouteLoadError } from "@/components/layout/RouteLoadError";
import { useStats } from "@/hooks/useStats";
import { loadFailed } from "@/lib/queryFailure";
import { strings } from "@/strings";
import { StatsPage } from "./lazyPages";

export function StatsRoute() {
  const stats = useStats();
  if (!stats.data && loadFailed(stats)) {
    return (
      <RouteLoadError
        message={strings.stats.loadError}
        onRetry={() => void stats.refetch()}
        retrying={stats.isFetching}
      />
    );
  }
  if (!stats.data) {
    return <LoadingStatus message={strings.loading.stats} />;
  }
  return <StatsPage stats={stats.data} />;
}
