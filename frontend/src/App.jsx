
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'

import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'
import FileTable from '@/components/dashboard/FileTable'

function App() {
  return (
    <TooltipProvider>
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />

        <div className="min-w-0 flex-1">
          <Header />

          <main className="p-8">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  All files
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                  Manage and access your stored files.
                </p>
              </div>

              <Button>
                <Upload className="mr-2 h-4 w-4" />
                Upload file
              </Button>
            </div>

            <FileTable />
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}

export default App
