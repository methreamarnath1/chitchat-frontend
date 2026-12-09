export function applyTheme(theme = 'system') {
  const darkMedia = window.matchMedia('(prefers-color-scheme: dark)')
  const dark = theme === 'dark' || (theme === 'system' && darkMedia.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  const themeColor = document.querySelector('meta[name="theme-color"]')
  if (themeColor) themeColor.content = dark ? '#000000' : '#ffffff'
  localStorage.setItem('theme', theme)
}

export function bootTheme() {
  applyTheme(localStorage.getItem('theme') || 'system')
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener?.('change', () => {
    if ((localStorage.getItem('theme') || 'system') === 'system') applyTheme('system')
  })
}
