
import {
    Cloud,
    Files,
    Clock3,
    Star,
    Trash2,
    Settings,
} from 'lucide-react'

const navigation = [
    { label: 'All files', icon: Files, value: 'all' },
    { label: 'Recent', icon: Clock3, value: 'recent' },
    { label: 'Starred', icon: Star },
    { label: 'Trash', icon: Trash2 },
]

function Sidebar({ activeView, onNavigate }) {
    return (
        <aside className="flex h-screen w-64 shrink-0 flex-col border-r bg-white p-5">
            <div className="mb-10 flex items-center gap-2">
                <Cloud className="h-7 w-7 text-blue-600" />
                <span className="text-xl font-semibold tracking-tight">
                    CloudBox
                </span>
            </div>

            <nav className="flex-1 space-y-2">
                {navigation.map(({ label, icon: Icon, value }) => {
                    const active = activeView === value
                    const enabled = Boolean(value)

                    return (
                        <button
                            key={label}
                            disabled={!enabled}
                            onClick={() => enabled && onNavigate(value)}
                            title={!enabled ? `${label} is not implemented yet` : label}
                            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active
                                    ? 'bg-blue-50 text-blue-700'
                                    : enabled
                                        ? 'text-gray-600 hover:bg-gray-100'
                                        : 'cursor-not-allowed text-gray-400'
                                }`}
                        >
                            <Icon className="h-5 w-5" />
                            {label}
                        </button>
                    )
                })}
            </nav>

            <button
                disabled
                className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-gray-400"
            >
                <Settings className="h-5 w-5" />
                Settings
            </button>
        </aside>
    )
}

export default Sidebar
