import { useEffect, useState } from 'react'

export default function useTheme() {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('cloudbox-theme')
    if (savedTheme) return savedTheme === 'dark'

    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode)
    localStorage.setItem('cloudbox-theme', isDarkMode ? 'dark' : 'light')
  }, [isDarkMode])

  function toggleTheme() {
    setIsDarkMode((current) => !current)
  }

  return { isDarkMode, toggleTheme }
}
