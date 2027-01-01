export const sample = {
  repo: "orbit-ui/combobox",
  number: "128",
  title: "Enter crashes the listbox when no options match",
  body: "Filter the list until it is empty, then press Enter. The handler reads the value of an undefined option.",
  demo: true,
  evidence: [
    {
      path: "src/components/ListBox.tsx",
      start: 42,
      code: `function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  const option = options[activeIndex]
  onSelect(option.value)
  closeList()
}`,
      matches: ["enter", "option", "list", "box"],
    },
    {
      path: "src/hooks/useActiveIndex.ts",
      start: 16,
      code: `function getActiveIndex(options: Option[]) {
  const first = options.findIndex(isEnabled)
  return first
}`,
      matches: ["option", "active", "index"],
    },
    {
      path: "src/utils/filterOptions.ts",
      start: 8,
      code: `export function filterOptions(options, query) {
  return options.filter(option =>
    option.label.toLowerCase().includes(query)
  )
}`,
      matches: ["filter", "option"],
    },
  ],
  analysis: {
    source: 0,
    quote: "onSelect(option.value)",
    cause:
      "When filtering removes every option, activeIndex becomes −1. The Enter handler reads option.value before checking whether an option exists.",
    fix: "Return early if the selected option is missing. Keep the list open so the user can change the filter.",
    test: `it('ignores Enter when no option matches', async () => {
  const onSelect = vi.fn()
  const user = userEvent.setup()
  render(<ListBox options={[]} onSelect={onSelect} />)
  await user.click(screen.getByRole('combobox'))
  await user.keyboard('{Enter}')
  expect(onSelect).not.toHaveBeenCalled()
})`,
  },
};
