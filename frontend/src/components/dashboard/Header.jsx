
import { Search, CircleUserRound, Cloud } from 'lucide-react'
import { Input } from '@/components/ui/input'

function Header({ searchQuery, onSearchChange }) {
    return (
        <header className="flex h-16 items-center justify-between gap-3 border-b bg-white px-4 sm:px-6 lg:px-8">
            <div className="flex shrink-0 items-center gap-2 md:hidden">
                <Cloud className="h-6 w-6 text-blue-600" />
                <span className="font-semibold">CloudBox</span>
            </div>

            <div className="relative w-full max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                    placeholder="Search your files..."
                    value={searchQuery}
                    onChange={(event) => onSearchChange(event.target.value)}
                    className="pl-10"
                />
            </div>

            <button
                className="shrink-0 rounded-full p-2 text-gray-500 hover:bg-gray-100"
                title="Profile"
            >
                <CircleUserRound className="h-6 w-6" />
            </button>
        </header>
    )
}

export default Header
