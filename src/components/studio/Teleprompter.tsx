import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Type } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface TeleprompterProps {
  text: string
  fontSize: number
  speed: number
  mirrored: boolean
  onChange: (patch: {
    text?: string
    fontSize?: number
    speed?: number
    mirrored?: boolean
  }) => void
}

/** Teleprompter com rolagem automática controlada e espelhamento para uso sob a câmera. */
export const Teleprompter = ({ text, fontSize, speed, mirrored, onChange }: TeleprompterProps) => {
  const [playing, setPlaying] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastRef = useRef<number>(0)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      return
    }
    lastRef.current = performance.now()
    const step = (now: number) => {
      const dt = (now - lastRef.current) / 1000
      lastRef.current = now
      const el = scrollRef.current
      if (el) {
        el.scrollTop += speed * dt
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setPlaying(false)
          return
        }
      }
      rafRef.current = requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [playing, speed])

  const reset = () => {
    setPlaying(false)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }

  return (
    <section className="rv-card overflow-hidden">
      <header className="flex items-center justify-between border-b px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Type className="h-4 w-4 text-brand-gold" />
          <h2 className="font-display text-sm font-semibold">Teleprompter</h2>
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            {text.trim() ? `${text.trim().split(/\s+/).length} palavras` : 'vazio'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={reset}
            aria-label="Voltar ao início"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Recolher"
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      {!collapsed ? (
        <div className="p-4">
          <div
            ref={scrollRef}
            className="rv-scroll-thin h-40 overflow-y-auto rounded-lg border bg-brand-ink px-4 py-3 text-white/90"
            style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
          >
            <p
              className="whitespace-pre-wrap leading-relaxed"
              style={{ fontSize: `${Math.max(14, fontSize * 0.55)}px` }}
            >
              {text ||
                'Escreva aqui o roteiro da aula. O texto aparece na prévia e, se ativado, dentro da gravação.'}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={playing ? 'secondary' : 'default'}
              className="gap-2"
              onClick={() => setPlaying((v) => !v)}
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Pausar' : 'Rolar'}
            </Button>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Label htmlFor="prompt-size" className="text-[11px]">
                Fonte
              </Label>
              <Slider
                id="prompt-size"
                value={[fontSize]}
                min={20}
                max={72}
                step={2}
                className="w-24"
                onValueChange={(v) => onChange({ fontSize: v[0] })}
              />
              <span className="w-8 tabular-nums">{fontSize}px</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Label className="text-[11px]">Velocidade</Label>
              <Slider
                value={[speed]}
                min={10}
                max={120}
                step={5}
                className="w-24"
                onValueChange={(v) => onChange({ speed: v[0] })}
              />
              <span className="w-10 tabular-nums">{speed}px/s</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span
                className={cn(
                  'text-[11px]',
                  mirrored ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                Espelhado
              </span>
              <Switch checked={mirrored} onCheckedChange={(v) => onChange({ mirrored: v })} />
            </div>
          </div>

          <textarea
            value={text}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder="Roteiro da aula…"
            className="mt-3 h-20 w-full resize-y rounded-lg border bg-background px-3 py-2 text-xs leading-relaxed outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>
      ) : null}
    </section>
  )
}

export default Teleprompter
