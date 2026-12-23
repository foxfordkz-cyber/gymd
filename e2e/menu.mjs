// Pages that share a button of the menu are switched at the top of their section.
const inside = {
  План: ['Тренировки', 'План недели'],
  Зал: ['Тренировки', 'Упражнения'],
  Цель: ['Еда', 'Цель'],
  Деньги: ['Еда', 'Деньги'],
  Тело: ['Прогресс', 'Тело'],
  Прогресс: ['Прогресс', 'Графики'],
  Календарь: ['Прогресс', 'Календарь'],
}
export async function tab(page, name) {
  const [section, title] = inside[name] ?? [name]
  await page.getByRole('navigation').getByRole('button', { name: section }).click()
  if (title)
    await page.getByRole('group', { name: section }).getByRole('button', { name: title }).click()
}
