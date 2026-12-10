
import { Search, CircleUserRound } from 'lucide-react'
import { Input } from '@/components/ui/input'

function Header() {
    return (
        <header className="flex h-20 items-center justify-between border-b bg-white px-8">
            <div className="relative w-full max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                    placeholder="Search your files..."
                    className="pl-10"
                />
            </div>

            <button
                className="ml-6 rounded-full p-2 text-gray-500 hover:bg-gray-100"
                title="Profile"
            >
                <CircleUserRound className="h-6 w-6" />
            </button>
        </header>
    )
}

export default Header
