import { useSetupCheck } from "./useSetupCheck";

/**
 * The helper files setup never asks for, and the guide needs. All false until
 * the setup check answers, so nothing is called missing by mistake.
 */
export function useMissingFiles() {
  const check = useSetupCheck().data;
  const files = check?.reference_files;
  // mame-curator-1294: loaded, not exists. A file that could not be read gives
  // the guide nothing, and one moved after start-up is still in use.
  const catver = files?.catver.loaded === false;
  const languages = files?.languages.loaded === false;
  return {
    // A listxml with no clone data groups nothing, the same as none at all.
    listxml: check?.cloneof_map_size === 0,
    catver,
    languages,
    // series.ini is left out: it changes nothing the guide offers.
    anyReferenceFile:
      catver ||
      languages ||
      files?.bestgames.loaded === false ||
      files?.mature.loaded === false,
  };
}
