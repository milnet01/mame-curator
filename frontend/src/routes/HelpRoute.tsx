import { useSearchParams } from "react-router";
import { LoadingStatus } from "@/components/layout/LoadingStatus";
import { RouteLoadError } from "@/components/layout/RouteLoadError";
import { useHelpIndex, useHelpTopic } from "@/hooks/useHelp";
import { loadFailed } from "@/lib/queryFailure";
import { strings } from "@/strings";
import { HelpPage } from "./lazyPages";

export function HelpRoute() {
  const index = useHelpIndex();
  const [searchParams, setSearchParams] = useSearchParams();
  // P07 § E: Cmd-K palette navigates to /help?topic=<slug>; HelpRoute
  // honours that query param so the picked topic is pre-selected.
  //
  // FP24 (HelpRoute setState-in-effect): the URL is the source of
  // truth — onSelect rewrites the search param so the next render
  // reads the new value, no useEffect/setState sync. A second
  // Cmd-K pick re-navigates and re-runs the read here.
  const selectedSlug = searchParams.get("topic");
  const topic = useHelpTopic(selectedSlug);

  if (!index.data && loadFailed(index)) {
    return (
      <RouteLoadError
        message={strings.help.loadError}
        onRetry={() => void index.refetch()}
        retrying={index.isFetching}
      />
    );
  }
  if (index.isLoading) {
    return <LoadingStatus message={strings.loading.help} />;
  }

  const topics = index.data?.topics ?? [];
  return (
    <HelpPage
      topics={topics}
      selectedSlug={selectedSlug}
      topicHtml={topic.data?.html ?? ""}
      topicLoading={topic.isLoading}
      topicError={!topic.data && loadFailed(topic)}
      onRetryTopic={() => void topic.refetch()}
      topicRetrying={topic.isFetching}
      onSelect={(slug) => {
        if (slug === null) setSearchParams({}, { replace: true });
        else setSearchParams({ topic: slug }, { replace: true });
      }}
    />
  );
}
