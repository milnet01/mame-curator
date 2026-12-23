/** The size of the picker's Home, root and Up buttons. */
export function quickJumpButtonProps(large?: boolean) {
  return large
    ? ({ size: "default", className: "min-h-12 text-xl" } as const)
    : ({ size: "sm" } as const);
}
