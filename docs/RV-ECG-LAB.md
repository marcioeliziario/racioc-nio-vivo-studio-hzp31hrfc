# RV ECG Lab — primeira entrega experimental

Implementação independente para ensino de ECG. Não incorpora código, vetores, binários ou textos do simulador histórico SkillStat. O motor soma componentes analíticos localizados temporalmente, com eventos ventriculares explícitos e variação determinística de RR no modelo de FA. Não foi adotado código ECGSYN (GPLv3).

## Como usar
- Abra **ECG Lab** no menu autenticado do Studio, inclusive no menu compacto do celular.
- Explore dez presets experimentais: sinusal, bradicardia e taquicardia sinusais, arritmia sinusal, FA, flutter 2:1, ectopia ventricular, BAV de primeiro grau, TV monomórfica e assistolia idealizada. Use FC alvo, ganho de 5/10/20 mm/mV, velocidade de 25/50 mm/s, congelamento e reinício.
- Faixas didáticas escolhidas pelo Raciocínio Vivo: sinusal 50–100 bpm, bradicardia sinusal 30–49 bpm, taquicardia sinusal 101–170 bpm. São limites deste simulador, não uma regra diagnóstica isolada. RVDecks experimentais antigos com bradicardia entre 50 e 59 bpm precisam ser reexportados com o preset sinusal.
- O modelo gera uma sessão de até 180 s; o término congela o traçado. Amostras digitais de uma derivação ilustrativa em 500 Hz, tempo em segundos e tensão em mV. A grade usa 150 mm lógicos; a dimensão física depende da tela. A estimativa de FC usa os eventos simulados na janela e não um detector de QRS clínico.
- Exporte a tira em CSV, ou um RVDeck com diagnóstico oculto e revelação na etapa seguinte. Importe o RVDeck em Apresentações. Também é possível inserir diretamente **+ ECG Lab** no editor e configurar o objeto nas propriedades.
- O tipo visual `{type:'ecg',engineVersion:1,config:{rhythm,bpm,seed,speed,gain,showDiagnosis}}` é validado na importação/exportação do RVDeck, JSON e armazenamento local. O motor é determinístico quando a configuração e a semente são iguais. A compatibilidade com visualizadores antigos não é garantida; requer esta versão do Studio.
- No modo apresentação, o professor e a projeção no mesmo navegador compartilham o relógio/estado de congelamento; a projeção não exibe botões. O controle remoto continua a controlar navegação e revelação conforme o Studio existente, mas ainda não altera os parâmetros do ECG.
- No modo Desafio a identificação fica oculta até uma resposta, sem repetição imediata do mesmo ritmo; pontuação e tentativas são da sessão e não são persistidas.

## Limitações e segurança
O sinal é esquemático e não foi calibrado/validado contra ECGs reais. O modelo de FA não reproduz a dinâmica completa da condução AV, flutter é 2:1 idealizado, PVC é um padrão periódico e TV é uma forma larga estilizada. A denominação dos presets é didática, não a conclusão diagnóstica de uma tira real. A revisão clínica de ondas, intervalos, amplitudes e artefatos deve preceder uso em cursos. Não é monitor nem ferramenta clínica. Não inserir dados de pacientes. Não há 12 derivações, importação de ECG real, áudio, integração com ausculta ou sincronização remota dos controles de ECG nesta fase.

## Verificação local
TypeScript, Vite build e 89 testes aprovados em cópia isolada do Studio com os arquivos modificados obtidos da branch de homologação. Inclui 13 novos testes de motor, schema, RVDeck e controles de UI. O build emite avisos de tamanho de chunk e importação dinâmica preexistente. Teste visual em Chromium não concluído porque o binário local do navegador não estava disponível. Validar visualmente desktop, iPad, telefone e projeção em homologação antes de merge/deploy.

## Referências para revisão
- MSD Manual profissional, Interpretation of Abnormal ECGs: https://www.msdmanuals.com/professional/multimedia/table/interpretation-of-abnormal-ecgs
- McSharry et al., modelo de geração sintética ECGSYN (referência científica, não código incorporado): https://physionet.org/content/ecgsyn/1.0.0/
