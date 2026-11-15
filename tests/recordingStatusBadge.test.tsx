/**
 * P-6.1 + P-15.1 — Testes do badge de estado por formato e do bloqueio de
 * navegação durante a finalização incompleta.
 *
 * Cenários cobertos aqui:
 *  (a) badge global: conclusão completa x conclusão parcial (por formato)
 *  (b) badges de formato: estado independente de 16:9 e 9:16
 *  (c) shouldBlockNavigation bloqueia durante finalização incompleta (P-15.1)
 *
 * Nota: a plataforma Skip não executa a suíte (vitest não instalado nela);
 * roda com `pnpm vitest run`.
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RecordingStatusBadge, AspectStatusBadges } from '@/components/studio/RecordingStatusBadge'
import {
  finalizationInitial,
  shouldBlockNavigation,
  uiLabelFor,
  type FinalizationState,
} from '@/lib/studio/recordingFlow'
import type { AspectStatusMap } from '@/types/studio'

const stateFor = (patch: Partial<FinalizationState>): FinalizationState => ({
  ...finalizationInitial,
  ...patch,
})

describe('P-6.1 — RecordingStatusBadge (estado global por formato)', () => {
  it('(a) conclusão COMPLETA mostra "Salvo localmente" e não exibe falhas', () => {
    render(
      <RecordingStatusBadge
        state={stateFor({
          phase: 'saved',
          saved: ['16:9', '9:16'],
          failed: [],
        })}
      />,
    )
    expect(screen.getByText('Salvo localmente')).toBeTruthy()
    expect(screen.queryByText(/falhou/i)).toBeNull()
  })

  it("(a) conclusão PARCIAL mostra 'Concluído parcialmente' — nunca 'Salvo localmente'", () => {
    render(
      <RecordingStatusBadge
        state={stateFor({
          phase: 'partial',
          saved: ['9:16'],
          failed: [
            { aspect: '16:9', stage: 'recording', message: 'não produziu dados' },
          ],
        })}
      />,
    )
    expect(screen.getByText('Concluído parcialmente')).toBeTruthy()
    expect(screen.queryByText('Salvo localmente')).toBeNull()
    // falha do formato exibida em pt-BR, com o aspecto identificado
    expect(screen.getByText(/16:9 não gravou/i)).toBeTruthy()
  })
})

describe('P-6.2 — ações de recuperação do badge global', () => {
  const partialState = stateFor({
    phase: 'partial',
    saved: ['9:16'],
    failed: [
      { aspect: '16:9', stage: 'storage', message: 'Falha ao salvar 16:9 no armazenamento local.' },
    ],
  })

  it('(a) falha de PERSISTÊNCIA (blob disponível): oferece "Tentar novamente" e não oferece nova gravação', () => {
    const onRetry = vi.fn()
    const onNew = vi.fn()
    render(
      <RecordingStatusBadge
        state={partialState}
        onRetry={onRetry}
        onNewRecording={onNew}
        retryAllowed={true}
      />,
    )
    const retry = screen.getByText('Tentar novamente')
    expect(screen.queryByText('Iniciar nova gravação')).toBeNull()
    retry.click()
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(onNew).not.toHaveBeenCalled()
  })

  it('(a) falha IRRECUPERÁVEL: troca "Tentar novamente" por "Iniciar nova gravação"', () => {
    const onRetry = vi.fn()
    const onNew = vi.fn()
    render(
      <RecordingStatusBadge
        state={partialState}
        onRetry={onRetry}
        onNewRecording={onNew}
        retryAllowed={false}
      />,
    )
    expect(screen.queryByText('Tentar novamente')).toBeNull()
    const fresh = screen.getByText('Iniciar nova gravação')
    fresh.click()
    expect(onNew).toHaveBeenCalledTimes(1)
    expect(onRetry).not.toHaveBeenCalled()
  })

  it('(a) "Concluir mesmo assim" continua disponível nos dois casos', () => {
    const onDiscard = vi.fn()
    const { unmount } = render(
      <RecordingStatusBadge
        state={partialState}
        onDiscardFailure={onDiscard}
        onRetry={() => {}}
        retryAllowed={true}
      />,
    )
    screen.getByText('Concluir mesmo assim').click()
    expect(onDiscard).toHaveBeenCalledTimes(1)
    unmount()
    render(
      <RecordingStatusBadge
        state={partialState}
        onDiscardFailure={onDiscard}
        onNewRecording={() => {}}
        retryAllowed={false}
      />,
    )
    screen.getByText('Concluir mesmo assim').click()
    expect(onDiscard).toHaveBeenCalledTimes(2)
  })
})

describe('P-6.1 — AspectStatusBadges (estado INDEPENDENTE por formato)', () => {
  it('(b) 16:9 gravando e 9:16 falho ao mesmo tempo, cada um com seu rótulo', () => {
    const status: AspectStatusMap = {
      '16:9': { phase: 'recording' },
      '9:16': { phase: 'failed', message: 'interrompida por um erro do navegador' },
    }
    render(<AspectStatusBadges status={status} />)
    expect(screen.getByText('Horizontal 16:9')).toBeTruthy()
    expect(screen.getByText('Vertical 9:16')).toBeTruthy()
    expect(screen.getByText('Gravando')).toBeTruthy()
    expect(screen.getByText('Falhou')).toBeTruthy()
  })

  it('(b) persistência confirmada tem precedência: formato salvo aparece como "Salvo localmente"', () => {
    const status: AspectStatusMap = {
      '16:9': { phase: 'failed', message: 'não produziu dados' },
      '9:16': { phase: 'done' },
    }
    render(<AspectStatusBadges status={status} persisted={{ '9:16': true }} />)
    expect(screen.getByText('Falhou')).toBeTruthy()
    expect(screen.getByText('Salvo localmente')).toBeTruthy()
  })

  it("(b) sem estado = 'Não gravando' para os dois formatos", () => {
    render(<AspectStatusBadges status={{}} />)
    expect(screen.getAllByText('Não gravando')).toHaveLength(2)
  })
})

describe('P-15.1 — bloqueio de navegação durante finalização incompleta', () => {
  it('(c) rótulos pt-BR das fases da finalização', () => {
    expect(uiLabelFor('recording')).toBe('Gravando')
    expect(uiLabelFor('finalizing')).toBe('Finalizando')
    expect(uiLabelFor('saving')).toBe('Salvando')
    expect(uiLabelFor('saved')).toBe('Salvo localmente')
    expect(uiLabelFor('save-failed')).toBe('Falha ao salvar')
    expect(uiLabelFor('partial')).toBe('Concluído parcialmente')
    expect(uiLabelFor('idle')).toBe('Pronto para gravar')
  })

  it('(c) finalização incompleta/partial bloqueia a navegação (guard ativo)', () => {
    // qualquer fase que ainda não confirmou TODOS os formatos bloqueia
    expect(shouldBlockNavigation('finalizing')).toBe(true)
    expect(shouldBlockNavigation('saving')).toBe(true)
    expect(shouldBlockNavigation('partial')).toBe(true)
    expect(shouldBlockNavigation('save-failed')).toBe(true)
    // liberado somente após persistência completa confirmada
    expect(shouldBlockNavigation('saved')).toBe(false)
  })
})
