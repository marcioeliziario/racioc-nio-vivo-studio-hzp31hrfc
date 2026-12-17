import { createRoot } from 'react-dom/client'
import { createBrowserRouter,RouterProvider,Outlet,NavLink,Navigate } from 'react-router-dom'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { Toaster } from '@/components/ui/toaster'
import { TooltipProvider } from '@/components/ui/tooltip'
import Biblioteca from '@/pages/Biblioteca'
import Apresentacoes from '@/pages/Apresentacoes'
import Estudio from '@/pages/Estudio'
import Configuracoes from '@/pages/Configuracoes'
import '../main.css'
function DesktopShell(){return <div className="min-h-screen"><header className="sticky top-0 z-30 border-b bg-white px-5 py-3"><div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-6"><div><strong className="font-display text-[#344E43]">Raciocínio Vivo Studio</strong><p className="text-xs text-muted-foreground">Perfil local · versão experimental</p></div><nav className="flex gap-3 text-sm">{[['/biblioteca','Biblioteca'],['/apresentacoes','Apresentações'],['/configuracoes','Identidade visual']].map(([to,label])=><NavLink key={to} to={to} className={({isActive})=>isActive?'rounded bg-secondary px-3 py-2 font-medium':'px-3 py-2'}>{label}</NavLink>)}</nav></div></header><Outlet/></div>}
const router=createBrowserRouter([{element:<DesktopShell/>,children:[{path:'/',element:<Navigate to="/biblioteca" replace/>},{path:'/biblioteca',element:<Biblioteca/>},{path:'/apresentacoes',element:<Apresentacoes/>},{path:'/estudio/:projectId',element:<Estudio/>},{path:'/configuracoes',element:<Configuracoes/>},{path:'*',element:<Navigate to="/biblioteca" replace/>}]}])
createRoot(document.getElementById('root')!).render(<TooltipProvider><Toaster/><Sonner/><RouterProvider router={router}/></TooltipProvider>)
