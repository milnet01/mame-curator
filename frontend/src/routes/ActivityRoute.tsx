import { useSearchParams } from "react-router";
import { LoadingStatus } from "@/components/layout/LoadingStatus";
import { RouteLoadError } from "@/components/layout/RouteLoadError";
import { useActivity } from "@/hooks/useActivity";
import { loadFailed } from "@/lib/queryFailure";
import { strings } from "@/strings";
import { ActivityPage } from "./lazyPages";

const ACTIVITY_PAGE_SIZE = 50;

export function ActivityRoute() {
  const [searchParams] = useSearchParams();
  const parsedPage = Number(searchParams.get("page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const activity = useActivity(page, ACTIVITY_PAGE_SIZE);

  if (!activity.data && loadFailed(activity)) {
    return (
      <RouteLoadError
        message={strings.activity.loadError}
        onRetry={() => void activity.refetch()}
        retrying={activity.isFetching}
      />
    );
  }
  if (activity.isLoading) {
    return <LoadingStatus message={strings.loading.activity} />;
  }

  const data = activity.data ?? {
    items: [],
    page,
    page_size: ACTIVITY_PAGE_SIZE,
    total: 0,
  };
  return (
    <ActivityPage
      pageSize={data.page_size}
      total={data.total}
      items={data.items}
    />
  );
}
