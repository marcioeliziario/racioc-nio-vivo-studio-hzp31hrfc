import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'

const NotFound = () => {
  const location = useLocation()

  useEffect(() => {
    console.error('404: rota inexistente', location.pathname)
  }, [location.pathname])

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="text-center">
        <p className="rv-label">Raciocínio Vivo Studio</p>
        <h1 className="mt-3 font-display text-4xl font-semibold">Página não encontrada</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O endereço <span className="font-mono text-xs">{location.pathname}</span> não existe no
          estúdio.
        </p>
        <Link
          to="/biblioteca"
          className="mt-6 inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Voltar para a biblioteca
        </Link>
      </div>
    </div>
  )
}

export default NotFound
