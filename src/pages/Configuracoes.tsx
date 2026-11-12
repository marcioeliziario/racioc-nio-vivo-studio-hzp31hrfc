import { useEffect, useState } from 'react'
import { Check, ImagePlus, Palette, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { settingsLogoUrl, studioService } from '@/services/studio'
import { BRAND } from '@/lib/studio/presets'
import type { StudioSettings } from '@/types/studio'
import { describeAuthError } from '@/lib/studio/authErrors'

const palette = ['#C69A3B', '#22262B', '#2F6E62', '#35558A', '#8C3F52', '#4A4F57']

const Configuracoes = () => {
  const [settings, setSettings] = useState<StudioSettings | null>(null)
  const [brandName, setBrandName] = useState('Raciocínio Vivo')
  const [tagline, setTagline] = useState('Conteúdo clínico de alto padrão')
  const [primary, setPrimary] = useState(BRAND.ink)
  const [accent, setAccent] = useState(BRAND.gold)
  const [watermark, setWatermark] = useState(true)
  const [fontSize, setFontSize] = useState(44)
  const [speed, setSpeed] = useState(45)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const value = await studioService.getSettings()
      if (value) {
        setSettings(value)
        setBrandName(value.brand_name || 'Raciocínio Vivo')
        setTagline(value.brand_tagline || '')
        setPrimary(value.primary_color || BRAND.ink)
        setAccent(value.accent_color || BRAND.gold)
        setWatermark(value.watermark ?? true)
        setFontSize(value.prompt_font_size || 44)
        setSpeed(value.prompt_speed || 45)
        setLogoPreview(settingsLogoUrl(value))
      }
      setLoading(false)
    }
    load()
  }, [])

  const pickLogo = (file: File | null) => {
    setLogoFile(file)
    if (file) setLogoPreview(URL.createObjectURL(file))
  }

  const save = async () => {
    setBusy(true)
    try {
      const form = new FormData()
      form.append('brand_name', brandName)
      form.append('brand_tagline', tagline)
      form.append('primary_color', primary)
      form.append('accent_color', accent)
      form.append('watermark', String(watermark))
      form.append('prompt_font_size', String(fontSize))
      form.append('prompt_speed', String(speed))
      if (logoFile) form.append('logo', logoFile)
      const saved = await studioService.saveSettings(
        settings?.id ?? null,
        form as unknown as Record<string, unknown>,
      )
      setSettings(saved)
      setLogoFile(null)
      setLogoPreview(settingsLogoUrl(saved))
      toast.success('Identidade visual salva.')
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8">
      <p className="rv-label">Configurações</p>
      <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Identidade visual</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
        Estes ajustes valem para todas as suas aulas: marca d'água das gravações, nome exibido e
        padrão do teleprompter.
      </p>

      <div className="mt-7 grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <section className="rv-card p-5">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
              <Palette className="h-4 w-4 text-brand-gold" /> Marca
            </h2>
            <div className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="brand">Nome exibido na marca d'água</Label>
                <Input
                  id="brand"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tagline">Assinatura / subtítulo</Label>
                <Input id="tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Cor principal</Label>
                <div className="flex flex-wrap gap-2">
                  {palette.map((color) => (
                    <button
                      key={`p-${color}`}
                      type="button"
                      onClick={() => setPrimary(color)}
                      className="h-8 w-8 rounded-full border-2 transition-transform hover:scale-105"
                      style={{
                        backgroundColor: color,
                        borderColor: primary === color ? '#C69A3B' : 'transparent',
                      }}
                      aria-label={`Cor principal ${color}`}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Cor de destaque (dourado da marca)</Label>
                <div className="flex flex-wrap gap-2">
                  {palette.map((color) => (
                    <button
                      key={`a-${color}`}
                      type="button"
                      onClick={() => setAccent(color)}
                      className="h-8 w-8 rounded-full border-2 transition-transform hover:scale-105"
                      style={{
                        backgroundColor: color,
                        borderColor: accent === color ? '#22262B' : 'transparent',
                      }}
                      aria-label={`Cor de destaque ${color}`}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="logo">Logotipo (PNG, JPG ou SVG)</Label>
                <label
                  htmlFor="logo"
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground hover:border-brand-gold/60 hover:text-foreground"
                >
                  <ImagePlus className="h-4 w-4 text-brand-gold" />
                  {logoFile ? logoFile.name : 'Escolher arquivo'}
                  <input
                    id="logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => pickLogo(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">Marca d'água nas gravações</p>
                  <p className="text-[11px] text-muted-foreground">
                    Exibe "{brandName}" no canto inferior direito do vídeo.
                  </p>
                </div>
                <Switch checked={watermark} onCheckedChange={setWatermark} />
              </div>
            </div>
          </section>

          <section className="rv-card p-5">
            <h2 className="font-display text-sm font-semibold">Teleprompter</h2>
            <div className="mt-4 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Tamanho da fonte</Label>
                  <span className="text-xs font-semibold text-muted-foreground">{fontSize}px</span>
                </div>
                <Slider
                  value={[fontSize]}
                  min={20}
                  max={80}
                  step={2}
                  onValueChange={(v) => setFontSize(v[0])}
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Velocidade de rolagem</Label>
                  <span className="text-xs font-semibold text-muted-foreground">{speed} px/s</span>
                </div>
                <Slider
                  value={[speed]}
                  min={10}
                  max={120}
                  step={5}
                  onValueChange={(v) => setSpeed(v[0])}
                />
              </div>
            </div>
          </section>

          <Button onClick={save} disabled={busy || loading} className="gap-2">
            <Check className="h-4 w-4" />
            {busy ? 'Salvando…' : 'Salvar identidade visual'}
          </Button>
        </div>

        <aside className="space-y-4">
          <div className="rv-card overflow-hidden">
            <div className="flex items-center justify-between border-b px-4 py-2.5">
              <span className="rv-label">Prévia na gravação</span>
              <span className="text-[10px] text-muted-foreground">16:9</span>
            </div>
            <div className="relative aspect-video w-full" style={{ backgroundColor: primary }}>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="Logotipo"
                    className="max-h-14 max-w-[55%] object-contain"
                  />
                ) : (
                  <>
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-full border-2"
                      style={{ borderColor: accent }}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
                    </span>
                    <span className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-white/85">
                      {brandName || 'Sua marca'}
                    </span>
                  </>
                )}
                <span className="text-[10px] uppercase tracking-[0.18em] text-white/45">
                  {tagline || 'assinatura'}
                </span>
              </div>
              {watermark ? (
                <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full border" style={{ borderColor: accent }} />
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-white/80">
                    {brandName}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border bg-brand-ink p-4 text-white/80">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-brand-gold" /> Privacidade
            </h3>
            <ul className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed">
              <li>· Vídeos e áudios nunca são enviados ao servidor.</li>
              <li>· O projeto guarda apenas roteiro, slides e ajustes.</li>
              <li>· Cada conta acessa somente os próprios projetos.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-dashed p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Próximos recursos
            </h3>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              A camada de anotações já aceita eventos de pressão do Apple Pencil no iPad e está
              pronta para receber a sincronização dedicada.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default Configuracoes
