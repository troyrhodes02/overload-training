import { router } from "expo-router";
import type { UseQueryResult } from "@tanstack/react-query";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import type { SharePreviewDto } from "@overload/shared/contracts/sharing";
import { ApiError } from "../api/errors";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";

/**
 * What a share screen shows while it has no live preview (Pitch 27): the
 * invalid and unavailable messages, a load error with Retry, or the skeleton
 * while it loads. Null once the preview is live. One rule for M3, M4a, M4b,
 * so a link revoked while an import screen is open says so instead of
 * loading forever (independent review #2).
 */
export function previewState(
  code: string,
  query: UseQueryResult<SharePreviewDto, ApiError>,
): React.ReactElement | null {
  const invalid =
    code === "" ||
    (query.error instanceof ApiError && query.error.code === "not_found");
  if (invalid || query.data?.status === "unavailable") {
    return (
      <StateView
        icon="link"
        title={invalid ? SHARE_COPY.invalid : SHARE_COPY.unavailable}
        action={{
          label: SHARE_COPY.openTitle,
          onPress: () => router.replace("/more/open-share"),
        }}
      />
    );
  }
  if (query.data?.status === "live") return null;
  if (query.isError) {
    return (
      <LoadErrorState
        error={query.error}
        subject="This shared workout"
        request={`GET /shared/${code}`}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  return <SkeletonCard rows={4} />;
}
