/**
 * User-facing string catalogue: every visible label, message, banner, error
 * description and button.
 *
 * The words live in the `strings_*.ts` files, one for each part of the app, so
 * each can be translated and stay under its line cap. This file puts them
 * together: import `strings` from `@/strings`, never from a part. English is
 * the only language for now.
 */
import { copyStrings } from "./strings_copy";
import { errorStrings } from "./strings_errors";
import { folderPickerStrings } from "./strings_folder_picker";
import { guideStrings } from "./strings_guide";
import { libraryStrings } from "./strings_library";
import { mediaCacheStrings } from "./strings_media_cache";
import { pageStrings } from "./strings_pages";
import { settingsStrings } from "./strings_settings";
import { settingsBackupStrings } from "./strings_settings_backup";
import { shellStrings } from "./strings_shell";
import { themeStrings } from "./strings_themes";

export const strings = {
  ...shellStrings,
  ...libraryStrings,
  ...pageStrings,
  settings: {
    ...settingsStrings,
    ...settingsBackupStrings,
    ...folderPickerStrings,
  },
  copy: copyStrings,
  errors: errorStrings,
  guide: guideStrings,
  mediaCache: mediaCacheStrings,
  themeFiles: themeStrings,
};

export { type FeaturedTile, type FeaturedTileQuery } from "./strings_library";
