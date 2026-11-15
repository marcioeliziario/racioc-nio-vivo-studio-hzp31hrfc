import { TriangleAlert } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface ExitConfirmDialogProps {
  open: boolean
  /** O que está em risco: gravação em andamento ou finalização/salvamento */
  mode: 'recording' | 'finalizing'
  onConfirmExit: () => void
  onCancel: () => void
}

/**
 * Diálogo de confirmação de saída do Estúdio (P-15.1).
 * Explica claramente o risco de perder a gravação antes de permitir navegar.
 */
const ExitConfirmDialog = ({ open, mode, onConfirmExit, onCancel }: ExitConfirmDialogProps) => (
  <Dialog open={open} onOpenChange={(next) => (next ? undefined : onCancel())}>
    <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <TriangleAlert className="h-5 w-5 text-amber-500" />
          {mode === 'recording' ? 'Sair durante a gravação?' : 'Sair durante a finalização?'}
        </DialogTitle>
        <DialogDescription asChild>
          <div className="space-y-2 text-sm leading-relaxed">
            {mode === 'recording' ? (
              <>
                <p>
                  Há uma <strong>gravação em andamento</strong>. Se você sair agora, os vídeos 16:9
                  e 9:16 serão <strong>interrompidos e descartados</strong> — nada foi salvo ainda.
                </p>
                <p>
                  As gravações ficam somente neste navegador e só são guardadas quando você clica em{' '}
                  <strong>Parar</strong> e o estúdio termina de salvar.
                </p>
              </>
            ) : (
              <>
                <p>
                  A gravação parou, mas os arquivos{' '}
                  <strong>ainda estão sendo finalizados e o salvamento está em andamento</strong>{' '}
                  neste navegador. Sair agora pode <strong>perder o que já foi capturado</strong>.
                </p>
                <p>Aguarde a mensagem “Salvo localmente” antes de sair.</p>
              </>
            )}
          </div>
        </DialogDescription>
      </DialogHeader>
      <DialogFooter className="gap-2 sm:gap-2">
        <Button variant="outline" onClick={onCancel} autoFocus>
          Continuar gravando
        </Button>
        <Button
          variant="destructive"
          onClick={onConfirmExit}
          className="bg-[#8E2F2F] hover:bg-[#7c2828]"
        >
          Sair e perder a gravação
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
)

export default ExitConfirmDialog
