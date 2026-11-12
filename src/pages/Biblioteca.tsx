import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clapperboard, Film, Plus, Search, Trash2, Video } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { projectThumbUrl, studioService } from '@/services/studio'
import { listTakes } from '@/lib/studio/localTakes'
import { formatBytes, formatDuration } from '@/lib/studio/presets'
import type { StudioProject } from '@/types/studio'
import { describeAuthError } from '@/lib/studio/authErrors'

const statusLabel: Record<StudioProject['status'], string> = {
  rascunho: 'Rascunho',
  em_gravacao: 'Em gravação',
  gravado: 'Gravado',
  publicado: 'Publicado',
}

const Biblioteca = () => {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<StudioProject[]>([])
  const [takesByProject, setTakesByProject] = useState<
    Record<string, { count: number; bytes: number }>
  >({})
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const list = await studioService.listProjects()
      setProjects(list)
      const takes = await listTakes()
      const grouped: Record<string, { count: number; bytes: number }> = {}
      for (const take of takes) {
        const entry = grouped[take.projectId] ?? { count: 0, bytes: 0 }
        entry.count += 1
        entry.bytes += take.bytes
        grouped[take.projectId] = entry
      }
      setTakesByProject(grouped)
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return projects
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(term) || (p.description || '').toLowerCase().includes(term),
    )
  }, [projects, query])

  const createProject = async () => {
    if (!title.trim()) {
      toast.error('Dê um nome à aula para começar.')
      return
    }
    setBusy(true)
    try {
      const project = await studioService.createProject({ title: title.trim(), description })
      toast.success('Aula criada. Vamos gravar?')
      setOpen(false)
      setTitle('')
      setDescription('')
      navigate(`/estudio/${project.id}`)
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  const removeProject = async (project: StudioProject) => {
    if (
      !window.confirm(
        `Excluir "${project.title}" e seus slides? As gravações locais deste projeto continuam no navegador.`,
      )
    )
      return
    try {
      await studioService.deleteProject(project.id)
      setProjects((prev) => prev.filter((p) => p.id !== project.id))
      toast.success('Projeto excluído.')
    } catch (error) {
      toast.error(describeAuthError(error))
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] px-5 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="rv-label">Biblioteca de aulas</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            Seus projetos de gravação
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
            Cada aula guarda o roteiro do teleprompter, os slides importados e o enquadramento
            independente dos formatos horizontal e vertical.
          </p>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Nova aula
        </Button>
      </div>

      <div className="mt-7 flex items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título ou descrição"
            className="pl-9"
          />
        </div>
        <span className="hidden text-xs text-muted-foreground sm:block">
          {projects.length} projeto{projects.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-xl border bg-white/60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed bg-white/70 p-12 text-center">
          <Clapperboard className="mx-auto h-8 w-8 text-brand-gold" />
          <h2 className="mt-3 font-display text-lg font-semibold">
            {projects.length ? 'Nenhuma aula encontrada' : 'Nenhum projeto ainda'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            {projects.length
              ? 'Ajuste a busca para encontrar a aula que você procura.'
              : 'Crie a primeira aula, importe seu PDF e grave os dois formatos em uma única tomada.'}
          </p>
          {!projects.length ? (
            <Button className="mt-5 gap-2" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Criar primeira aula
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const thumb = projectThumbUrl(project)
            const takes = takesByProject[project.id]
            return (
              <article
                key={project.id}
                className="group overflow-hidden rounded-xl border bg-card shadow-subtle transition-shadow hover:shadow-elevation"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/estudio/${project.id}`)}
                  className="block w-full text-left"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-brand-ink">
                    {thumb ? (
                      <img src={thumb} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <span className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-brand-gold/70">
                          <span className="h-2.5 w-2.5 rounded-full bg-brand-gold" />
                        </span>
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/90">
                      {statusLabel[project.status] || 'Rascunho'}
                    </span>
                    <span className="absolute inset-0 bg-brand-gold/0 transition-colors group-hover:bg-brand-gold/10" />
                  </div>
                </button>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-[15px] font-semibold">
                        {project.title}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 min-h-[2.2rem] text-xs leading-relaxed text-muted-foreground">
                        {project.description || 'Sem descrição.'}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeProject(project)}
                      aria-label={`Excluir ${project.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Film className="h-3.5 w-3.5" />
                      {takes
                        ? `${takes.count} tomada(s) · ${formatBytes(takes.bytes)}`
                        : 'Sem tomada local'}
                    </span>
                    <span>{new Date(project.updated).toLocaleDateString('pt-BR')}</span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <section className="mt-10 grid gap-4 rounded-xl border bg-white/70 p-5 sm:grid-cols-3">
        {[
          {
            icon: Video,
            title: 'Dois formatos, uma tomada',
            text: '16:9 e 9:16 são gravados ao mesmo tempo, cada um com seu enquadramento.',
          },
          {
            icon: Film,
            title: 'Arquivos no seu Mac',
            text: 'O vídeo é montado no navegador e você baixa o arquivo quando quiser.',
          },
          {
            icon: Clapperboard,
            title: 'Retome de onde parou',
            text: 'Slides, roteiro e ajustes de quadro ficam salvos no seu projeto.',
          },
        ].map((item) => (
          <div key={item.title} className="flex gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-gold/12 text-brand-gold">
              <item.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">{item.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
          </div>
        ))}
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova aula</DialogTitle>
            <DialogDescription>
              Dê um nome ao projeto. Você poderá importar slides e ajustar os enquadramentos em
              seguida.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="title">Título da aula</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Interpretação de gasometria arterial"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Descrição (opcional)</Label>
              <Input
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Objetivo da aula, público, módulo…"
              />
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Duração máxima recomendada por tomada: {formatDuration(30 * 60 * 1000)} (30 min).
              Tomadas longas podem ser divididas em partes.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={createProject} disabled={busy}>
              {busy ? 'Criando…' : 'Criar aula'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default Biblioteca
