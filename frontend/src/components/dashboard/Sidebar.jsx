
import {
    Cloud,
    Files,
    Clock3,
} from 'lucide-react'

const navigation = [
    { label: 'All files', icon: Files, value: 'all' },
    { label: 'Recent', icon: Clock3, value: 'recent' },
]

function Sidebar({ activeView, onNavigate }) {
    return (
        <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-border bg-sidebar p-5 text-sidebar-foreground">
            <div className="mb-10 flex items-center gap-2">
                <Cloud className="h-7 w-7 text-blue-600" />
                <span className="text-xl font-semibold tracking-tight">
                    CloudBox
                </span>
            </div>

            <nav className="flex-1 space-y-2">
                {navigation.map(({ label, icon: Icon, value }) => {
                    const active = activeView === value

                    return (
                        <button
                            key={label}
                            onClick={() => onNavigate(value)}
                            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active
                                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                                }`}
                        >
                            <Icon className="h-5 w-5" />
                            {label}
                        </button>
                    )
                })}
            </nav>
        </aside>
    )
}

export default Sidebar
