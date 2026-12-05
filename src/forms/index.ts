/**
 * Dominio `forms` (`@pedrocalasblasco/geoblocks/forms`): primitivas de formulario
 * sin framework de UI. Solo depende de `core` (ver docs/adr/0000-estructura-paquete.md).
 */

export { default as GBFormField } from './components/GBFormField.vue'
export { default as GBButton } from './components/GBButton.vue'
export { default as GBIconButton } from './components/GBIconButton.vue'
export { default as GBInput } from './components/GBInput.vue'
export { default as GBSelect } from './components/GBSelect.vue'
export { default as GBCheckbox } from './components/GBCheckbox.vue'
export { default as GBSwitch } from './components/GBSwitch.vue'
export { default as GBRadioGroup } from './components/GBRadioGroup.vue'
export { default as GBDatePicker } from './components/GBDatePicker.vue'
export { default as GBDateRangePicker } from './components/GBDateRangePicker.vue'
export { default as GBSearchInput } from './components/GBSearchInput.vue'
export { default as GBMenu } from './components/GBMenu.vue'
export { default as GBSlider } from './components/GBSlider.vue'
export { default as GBCollapsible } from './components/GBCollapsible.vue'
export { default as GBTreeList } from './components/GBTreeList.vue'

export { hydrologicalYearStart } from './utils/dates'
export { checkState, findNode, isGroup, leafIds, toggleNode } from './utils/tree'

export type {
  ButtonVariant,
  ControlSize,
  FieldProps,
  SelectGroup,
  SelectOption,
  SelectValue,
} from './types/common'
export type { FormFieldProps, FormFieldSlotProps } from './types/FormFieldProps'
export type { ButtonEmits, ButtonProps } from './types/ButtonProps'
export type { IconButtonEmits, IconButtonProps } from './types/IconButtonProps'
export type { InputEmits, InputProps, InputType } from './types/InputProps'
export type {
  SelectChipSlotProps,
  SelectEmits,
  SelectOptionSlotProps,
  SelectProps,
} from './types/SelectProps'
export type { CheckboxEmits, CheckboxProps } from './types/CheckboxProps'
export type { SwitchEmits, SwitchProps } from './types/SwitchProps'
export type { RadioGroupEmits, RadioGroupProps } from './types/RadioGroupProps'
export type { DatePickerEmits, DatePickerProps } from './types/DatePickerProps'
export type {
  DateRange,
  DateRangePickerEmits,
  DateRangePickerProps,
  DateRangePreset,
  DateRangePresetId,
} from './types/DateRangePickerProps'
export type {
  FetchSuggestions,
  SearchInputEmits,
  SearchInputProps,
  SearchInputTrigger,
  SearchSuggestion,
} from './types/SearchInputProps'
export type {
  MenuActionItem,
  MenuCheckboxItem,
  MenuEmits,
  MenuEntry,
  MenuItem,
  MenuProps,
  MenuRadioItem,
  MenuSeparator,
} from './types/MenuProps'
export type { SliderEmits, SliderProps } from './types/SliderProps'
export type { CollapsibleEmits, CollapsibleProps } from './types/CollapsibleProps'
export type {
  TreeCheckState,
  TreeListEmits,
  TreeListProps,
  TreeNode,
  TreeNodeAction,
  TreeNodeSlotProps,
  TreeSelection,
} from './types/TreeListProps'
