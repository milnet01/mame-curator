import { PrefSelect } from "@/components/settings/PrefSelect";
import { PrefSwitch } from "@/components/settings/PrefSwitch";
import { ThemeSection } from "@/components/settings/ThemeSection";
import { strings } from "@/strings";
import type { AppConfigResponse } from "@/api/types";
import {
  CardsPerRowHintSchema,
  CartClearOnCopySchema,
  SortKeySchema,
} from "@/api/types";

type UiCfg = AppConfigResponse["ui"];
type CardsPerRowHint = UiCfg["cards_per_row_hint"];
type CardsPerRowKey = keyof typeof strings.settings.cardsPerRowOptions;

// mame-curator-1251 (RR-09-9): each list is its schema's own.
const DEFAULT_SORT_VALUES = SortKeySchema.options;
const CARDS_PER_ROW_VALUES = CardsPerRowHintSchema.options.map((o) => o.value);
const CART_CLEAR_VALUES = CartClearOnCopySchema.options;

interface UiTabProps {
  ui: UiCfg;
  onChange: <K extends keyof UiCfg>(key: K, value: UiCfg[K]) => void;
}

/** The Interface tab: theme and how the Library looks and behaves. */
export function UiTab({ ui, onChange }: UiTabProps) {
  return (
    <>
      <ThemeSection />
      <PrefSwitch
        id="ui-show-alternatives"
        label={strings.settings.uiLabels.show_alternatives_indicator}
        checked={ui.show_alternatives_indicator}
        onChange={(v) => onChange("show_alternatives_indicator", v)}
      />
      <PrefSelect
        id="ui-default-sort"
        label={strings.settings.uiLabels.default_sort}
        value={ui.default_sort}
        options={DEFAULT_SORT_VALUES.map((v) => ({
          value: v,
          label: strings.settings.defaultSortOptions[v],
        }))}
        onChange={(v) => onChange("default_sort", v)}
      />
      <PrefSelect
        id="ui-cart-clear-on-copy"
        label={strings.settings.uiLabels.cart_clear_on_copy}
        value={ui.cart_clear_on_copy}
        options={CART_CLEAR_VALUES.map((v) => ({
          value: v,
          label: strings.settings.uiLabels.cart_clear_on_copy_options[v],
        }))}
        onChange={(v) => onChange("cart_clear_on_copy", v)}
      />
      <PrefSelect
        id="ui-cards-per-row"
        label={strings.settings.uiLabels.cards_per_row_hint}
        value={String(ui.cards_per_row_hint) as CardsPerRowKey}
        options={CARDS_PER_ROW_VALUES.map((v) => ({
          value: String(v) as CardsPerRowKey,
          label:
            strings.settings.cardsPerRowOptions[String(v) as CardsPerRowKey],
        }))}
        onChange={(v) =>
          onChange(
            "cards_per_row_hint",
            v === "auto" ? "auto" : (Number(v) as CardsPerRowHint),
          )
        }
      />
    </>
  );
}
