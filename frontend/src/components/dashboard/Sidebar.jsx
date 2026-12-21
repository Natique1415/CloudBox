
import {
    Cloud,
    Files,
    Clock3,
} from 'lucide-react'

const navigation = [
    { label: 'All files', icon: Files, value: 'all' },
    { label: 'Recent', icon: Clock3, value: 'recent' },
]

function Sidebar({ activeView, onNavigate, rootDropProps }) {
    return (
        <aside className="flex shrink-0 flex-col border-b border-border bg-sidebar p-2 text-sidebar-foreground md:sticky md:top-0 md:h-screen md:w-56 md:border-r md:border-b-0 md:p-5 lg:w-64">
            <div className="mb-10 hidden items-center gap-2 md:flex">
                <Cloud className="h-7 w-7 text-blue-600" />
                <span className="text-xl font-semibold tracking-tight">
                    CloudBox
                </span>
            </div>

            <nav className="flex flex-1 gap-2 md:flex-col">
                {navigation.map(({ label, icon: Icon, value }) => {
                    const active = activeView === value

                    return (
                        <button
                            key={label}
                            {...(value === 'all' && rootDropProps)}
                            onClick={() => onNavigate(value)}
                            className={`flex w-full items-center justify-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition md:justify-start ${active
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
