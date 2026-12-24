/**
 * mame-curator-1251 (RL-38): each zod schema in `./schemas*.ts` checks
 * the shape its interface or type in `./types*.ts` declares. A call site that
 * infers its type from the schema would otherwise compile with a field the
 * interface gained and the schema lacks, then fail at runtime with
 * `response_shape_invalid`. `tsc -b` fails here on any pair that differs.
 *
 * Types only: nothing here runs. `__tests__/schemaParity.test.ts` checks that
 * every schema is listed.
 */
import type { z } from "zod";
import type * as S from "./schemas";
import type * as T from "./types";

type Equal<A, B> =
  (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2
    ? true
    : false;
type Expect<Ok extends true> = Ok;

export type SchemaTypeParity = [
  Expect<Equal<z.output<typeof S.FieldErrorSchema>, T.FieldError>>,
  Expect<Equal<z.output<typeof S.ApiErrorBodySchema>, T.ApiErrorBody>>,
  Expect<Equal<z.output<typeof S.DriverStatusSchema>, T.DriverStatus>>,
  Expect<Equal<z.output<typeof S.RomSchema>, T.Rom>>,
  Expect<Equal<z.output<typeof S.BiosSetSchema>, T.BiosSet>>,
  Expect<Equal<z.output<typeof S.MachineSchema>, T.Machine>>,
  Expect<Equal<z.output<typeof S.TiebreakerHitSchema>, T.TiebreakerHit>>,
  Expect<Equal<z.output<typeof S.SessionSchema>, T.Session>>,
  Expect<Equal<z.output<typeof S.ConflictStrategySchema>, T.ConflictStrategy>>,
  Expect<
    Equal<z.output<typeof S.AppendDecisionKindSchema>, T.AppendDecisionKind>
  >,
  Expect<Equal<z.output<typeof S.AppendDecisionSchema>, T.AppendDecision>>,
  Expect<Equal<z.output<typeof S.CopyReportStatusSchema>, T.CopyReportStatus>>,
  Expect<Equal<z.output<typeof S.PathsConfigSchema>, T.PathsConfig>>,
  Expect<Equal<z.output<typeof S.ServerConfigSchema>, T.ServerConfig>>,
  Expect<Equal<z.output<typeof S.FsConfigSchema>, T.FsConfig>>,
  Expect<Equal<z.output<typeof S.MediaConfigSchema>, T.MediaConfig>>,
  Expect<Equal<z.output<typeof S.WikipediaExtractSchema>, T.WikipediaExtract>>,
  Expect<Equal<z.output<typeof S.MediaKindSchema>, T.MediaKind>>,
  Expect<
    Equal<z.output<typeof S.SourceReadinessRowSchema>, T.SourceReadinessRow>
  >,
  Expect<Equal<z.output<typeof S.SourceReadinessSchema>, T.SourceReadiness>>,
  Expect<Equal<z.output<typeof S.SourceSecretSchema>, T.SourceSecret>>,
  Expect<Equal<z.output<typeof S.ThemeNameSchema>, T.ThemeName>>,
  Expect<Equal<z.output<typeof S.ThemeBaseSchema>, T.ThemeBase>>,
  Expect<Equal<z.output<typeof S.ThemeColorSchema>, T.ThemeColor>>,
  Expect<Equal<z.output<typeof S.ThemeFileSchema>, T.ThemeFile>>,
  Expect<Equal<z.output<typeof S.ThemeImportSchema>, T.ThemeImport>>,
  Expect<Equal<z.output<typeof S.ThemeWarningSchema>, T.ThemeWarning>>,
  Expect<Equal<z.output<typeof S.ThemeCheckSchema>, T.ThemeCheck>>,
  Expect<Equal<z.output<typeof S.SavedThemeSchema>, T.SavedTheme>>,
  Expect<Equal<z.output<typeof S.ThemesListingSchema>, T.ThemesListing>>,
  Expect<Equal<z.output<typeof S.LayoutNameSchema>, T.LayoutName>>,
  Expect<Equal<z.output<typeof S.SortKeySchema>, T.SortKey>>,
  Expect<Equal<z.output<typeof S.CardsPerRowHintSchema>, T.CardsPerRowHint>>,
  Expect<Equal<z.output<typeof S.CartClearOnCopySchema>, T.CartClearOnCopy>>,
  Expect<Equal<z.output<typeof S.UiConfigSchema>, T.UiConfig>>,
  Expect<Equal<z.output<typeof S.UpdatesConfigSchema>, T.UpdatesConfig>>,
  Expect<Equal<z.output<typeof S.FilterConfigSchema>, T.FilterConfig>>,
  Expect<
    Equal<z.output<typeof S.AppConfigResponseSchema>, T.AppConfigResponse>
  >,
  Expect<Equal<z.output<typeof S.BadgeSchema>, T.Badge>>,
  Expect<Equal<z.output<typeof S.PictureChoiceSchema>, T.PictureChoice>>,
  Expect<Equal<z.output<typeof S.PictureCandidateSchema>, T.PictureCandidate>>,
  Expect<
    Equal<z.output<typeof S.PictureCandidatesSchema>, T.PictureCandidates>
  >,
  Expect<Equal<z.output<typeof S.PictureRetrySchema>, T.PictureRetry>>,
  Expect<Equal<z.output<typeof S.MediaCacheUsageSchema>, T.MediaCacheUsage>>,
  Expect<
    Equal<z.output<typeof S.MediaCacheClearedSchema>, T.MediaCacheCleared>
  >,
  Expect<
    Equal<z.output<typeof S.PictureChoiceViewSchema>, T.PictureChoiceView>
  >,
  Expect<Equal<z.output<typeof S.GameCardSchema>, T.GameCard>>,
  Expect<Equal<z.output<typeof S.GamesPageSchema>, T.GamesPage>>,
  Expect<Equal<z.output<typeof S.ValidateRequestSchema>, T.ValidateRequest>>,
  Expect<Equal<z.output<typeof S.ValidateResponseSchema>, T.ValidateResponse>>,
  Expect<Equal<z.output<typeof S.GameDetailSchema>, T.GameDetail>>,
  Expect<Equal<z.output<typeof S.AlternativesSchema>, T.Alternatives>>,
  Expect<Equal<z.output<typeof S.LibraryFacetsSchema>, T.LibraryFacets>>,
  Expect<Equal<z.output<typeof S.LanguageChoicesSchema>, T.LanguageChoices>>,
  Expect<Equal<z.output<typeof S.LaunchResponseSchema>, T.LaunchResponse>>,
  Expect<Equal<z.output<typeof S.ExplanationSchema>, T.Explanation>>,
  Expect<Equal<z.output<typeof S.NotesSchema>, T.Notes>>,
  Expect<Equal<z.output<typeof S.NotesPutRequestSchema>, T.NotesPutRequest>>,
  Expect<Equal<z.output<typeof S.StatsSchema>, T.Stats>>,
  Expect<Equal<z.output<typeof S.OverridesViewSchema>, T.OverridesView>>,
  Expect<
    Equal<z.output<typeof S.OverridePostRequestSchema>, T.OverridePostRequest>
  >,
  Expect<Equal<z.output<typeof S.SessionsListingSchema>, T.SessionsListing>>,
  Expect<
    Equal<z.output<typeof S.SessionUpsertRequestSchema>, T.SessionUpsertRequest>
  >,
  Expect<Equal<z.output<typeof S.ReviewStateValueSchema>, T.ReviewStateValue>>,
  Expect<Equal<z.output<typeof S.StateViewSchema>, T.StateView>>,
  Expect<Equal<z.output<typeof S.StatePostRequestSchema>, T.StatePostRequest>>,
  Expect<Equal<z.output<typeof S.SnapshotSchema>, T.Snapshot>>,
  Expect<Equal<z.output<typeof S.SnapshotsListingSchema>, T.SnapshotsListing>>,
  Expect<
    Equal<z.output<typeof S.ConfigExportBundleSchema>, T.ConfigExportBundle>
  >,
  Expect<Equal<z.output<typeof S.CopyJobRequestSchema>, T.CopyJobRequest>>,
  Expect<Equal<z.output<typeof S.DryRunReportSchema>, T.DryRunReport>>,
  Expect<Equal<z.output<typeof S.JobAcceptedSchema>, T.JobAccepted>>,
  Expect<Equal<z.output<typeof S.JobStateSchema>, T.JobState>>,
  Expect<Equal<z.output<typeof S.JobStatusSchema>, T.JobStatus>>,
  Expect<Equal<z.output<typeof S.JobEventNameSchema>, T.JobEventName>>,
  Expect<Equal<z.output<typeof S.JobEventSchema>, T.JobEvent>>,
  Expect<Equal<z.output<typeof S.CopyAbortRequestSchema>, T.CopyAbortRequest>>,
  Expect<Equal<z.output<typeof S.HistoryItemSchema>, T.HistoryItem>>,
  Expect<Equal<z.output<typeof S.HistoryListingSchema>, T.HistoryListing>>,
  Expect<Equal<z.output<typeof S.CopyNameSchema>, T.CopyName>>,
  Expect<Equal<z.output<typeof S.CopyNamesSchema>, T.CopyNames>>,
  Expect<Equal<z.output<typeof S.ActivityPageSchema>, T.ActivityPage>>,
  Expect<Equal<z.output<typeof S.FsEntrySchema>, T.FsEntry>>,
  Expect<Equal<z.output<typeof S.FsListingSchema>, T.FsListing>>,
  Expect<Equal<z.output<typeof S.FsPathSchema>, T.FsPath>>,
  Expect<Equal<z.output<typeof S.FsAllowedRootSchema>, T.FsAllowedRoot>>,
  Expect<Equal<z.output<typeof S.FsAllowedRootsSchema>, T.FsAllowedRoots>>,
  Expect<Equal<z.output<typeof S.FsDriveRootsSchema>, T.FsDriveRoots>>,
  Expect<
    Equal<z.output<typeof S.FsGrantRootRequestSchema>, T.FsGrantRootRequest>
  >,
  Expect<
    Equal<z.output<typeof S.FsMakeFolderRequestSchema>, T.FsMakeFolderRequest>
  >,
  Expect<Equal<z.output<typeof S.SetupPathStatusSchema>, T.SetupPathStatus>>,
  Expect<Equal<z.output<typeof S.SetupPathsSchema>, T.SetupPaths>>,
  Expect<
    Equal<z.output<typeof S.SetupReferenceStatusSchema>, T.SetupReferenceStatus>
  >,
  Expect<
    Equal<z.output<typeof S.SetupReferenceFilesSchema>, T.SetupReferenceFiles>
  >,
  Expect<Equal<z.output<typeof S.DatCheckSchema>, T.DatCheck>>,
  Expect<Equal<z.output<typeof S.SetupCheckSchema>, T.SetupCheck>>,
  Expect<Equal<z.output<typeof S.AppUpdateInfoSchema>, T.AppUpdateInfo>>,
  Expect<Equal<z.output<typeof S.IniPreviewSchema>, T.IniPreview>>,
  Expect<
    Equal<z.output<typeof S.UpdateApplyResultSchema>, T.UpdateApplyResult>
  >,
  Expect<Equal<z.output<typeof S.UpdatesCheckSchema>, T.UpdatesCheck>>,
  Expect<Equal<z.output<typeof S.HelpTopicSchema>, T.HelpTopic>>,
  Expect<Equal<z.output<typeof S.HelpIndexSchema>, T.HelpIndex>>,
  Expect<Equal<z.output<typeof S.HelpContentSchema>, T.HelpContent>>,
];
