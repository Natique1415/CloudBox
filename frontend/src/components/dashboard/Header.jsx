
import {
    Search,
    CircleUserRound,
    Cloud,
    Sun,
    Moon,
} from 'lucide-react'

import { Input } from '@/components/ui/input'

function Header({
    searchQuery,
    onSearchChange,
    isDarkMode,
    onToggleTheme,
}) {
    return (
        <header className="flex h-16 items-center justify-between gap-3 border-b bg-background px-4 text-foreground sm:px-6 lg:px-8">
            <div className="flex shrink-0 items-center gap-2 md:hidden">
                <Cloud className="h-6 w-6 text-blue-600" />
                <span className="hidden font-semibold sm:inline">CloudBox</span>
            </div>

            <div className="relative w-full max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    placeholder="Search your files..."
                    value={searchQuery}
                    onChange={(event) => onSearchChange(event.target.value)}
                    className="pl-10"
                />
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <button
                    onClick={onToggleTheme}
                    className="rounded-full p-2 text-muted-foreground transition hover:bg-accent hover:text-accent-foreground"
                    title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                    aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                    {isDarkMode ? (
                        <Sun className="h-5 w-5" />
                    ) : (
                        <Moon className="h-5 w-5" />
                    )}
                </button>

                <button
                    className="rounded-full p-2 text-muted-foreground transition hover:bg-accent hover:text-accent-foreground"
                    title="Profile"
                >
                    <CircleUserRound className="h-6 w-6" />
                </button>
            </div>
        </header>
    )
}

export default Header
