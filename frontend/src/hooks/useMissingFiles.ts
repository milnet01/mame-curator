import { useSetupCheck } from "./useSetupCheck";

/**
 * The helper files setup never asks for, and the guide needs. All false until
 * the setup check answers, so nothing is called missing by mistake.
 */
export function useMissingFiles() {
  const check = useSetupCheck().data;
  const files = check?.reference_files;
  const catver = files?.catver.exists === false;
  const languages = files?.languages.exists === false;
  return {
    // A listxml with no clone data groups nothing, the same as none at all.
    listxml:
      check !== undefined &&
      (!check.reference_files.listxml.exists || check.cloneof_map_size === 0),
    catver,
    languages,
    // series.ini is left out: it changes nothing the guide offers.
    anyReferenceFile:
      catver ||
      languages ||
      files?.bestgames.exists === false ||
      files?.mature.exists === false,
  };
}
