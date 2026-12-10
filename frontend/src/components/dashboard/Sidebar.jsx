
import {
    Cloud,
    Files,
    Clock3,
    Star,
    Trash2,
    Settings,
} from 'lucide-react'

const navigation = [
    { label: 'All files', icon: Files, active: true },
    { label: 'Recent', icon: Clock3 },
    { label: 'Starred', icon: Star },
    { label: 'Trash', icon: Trash2 },
]

function Sidebar() {
    return (
        <aside className="flex h-screen w-64 shrink-0 flex-col border-r bg-white p-5">
            <div className="mb-10 flex items-center gap-2">
                <Cloud className="h-7 w-7 text-blue-600" />
                <span className="text-xl font-semibold tracking-tight">
                    CloudBox
                </span>
            </div>

            <nav className="flex-1 space-y-2">
                {navigation.map(({ label, icon: Icon, active }) => (
                    <button
                        key={label}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                            }`}
                    >
                        <Icon className="h-5 w-5" />
                        {label}
                    </button>
                ))}
            </nav>

            <button className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-gray-600 hover:bg-gray-100">
                <Settings className="h-5 w-5" />
                Settings
            </button>
        </aside>
    )
}

export default Sidebar
