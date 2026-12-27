# Modelo próprio do CRM: especificação e situação

Especificação enviada pelo Neto em 27/12/2026, comparada com o código da versão 0.17.0. A ordem no fim é
**proposta**, ainda sem aprovação. Cada entrega terá o próprio desenho antes de ser construída.

## Princípios

- Vários clientes no mesmo sistema, cada um com a marca dele. O Contato é o centro de tudo.
- Etiquetas e campos personalizados valem em todo lugar. Tudo gera registro que dá para auditar.
- Origem do lead guardada por nós. Permissão por cargo. LGPD desde a base.
- Construção própria: a SOE Sales é referência de função; nenhum código ou texto dela é copiado.

## Situação por fase

| Fase                          | Já existe                                                                                                                    | Falta                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Fundação                   | Empresas e clientes separados; cargos e permissões; registros; departamentos; etiquetas; campos personalizados (só no banco) | Horário por departamento; telas dos campos; biblioteca de áudios; notificações; limite de armazenamento; exportar e apagar dados (LGPD)                              |
| 1. Captação                   | Campo de origem, sem ser obrigatório; telefone repetido barrado; etapa com marca "avisa anúncios", ainda sem envio           | Página/Campanha, formulários, landing pages, Meta Lead Ads, clique para WhatsApp, atribuição, juntar repetidos, CAPI, distribuição, painel de tráfego                |
| 2. Conversas                  | Inbox, setores, transferência com motivo, ligações, arquivos                                                                 | Quadro por estado, SLA, janela de 24h, respostas rápidas, modelos interativos, pesquisa, sentimento, agendadas, grupos, supervisão. Nada foi testado com número real |
| 3. Contatos                   | Cadastro, etiquetas, responsável                                                                                             | Canais por contato, grupos, juntar repetidos, vínculo com empresa, memória da IA, importar e exportar                                                                |
| 4. Automações e IA            | Nada na ROTA; o VB Solution serve de referência                                                                              | Tudo                                                                                                                                                                 |
| 5. CRM                        | Vários funis, cards com valor, responsável e tempo, produtos, checklist, motivo de perda, tarefas, reuniões, indicadores     | Fila de pré-venda, cadências, documentos e assinatura, automação por etiqueta, roleta, limpeza de base, exportar relatórios                                          |
| 6. Agendamentos               | Agenda da equipe; no banco: agendas, profissionais, serviços e horários                                                      | Autoagendamento por link, lembretes, recorrência, feriados, ocupação e faltas                                                                                        |
| 7. Campanhas e instâncias     | Tela de Conexões                                                                                                             | Disparo, descadastro, saúde do número, API oficial, custos, importar histórico                                                                                       |
| 8. Financeiro e marca própria | Planos, licenças, cobranças marcadas à mão, módulos por cliente, cores de quem vendeu                                        | Contas a pagar e receber, bancos, fluxo de caixa, nota fiscal, cobrança automática, franquia e excedente                                                             |
| 9. Plataforma                 | Nada                                                                                                                         | Tudo                                                                                                                                                                 |

## Critérios de aceite

- Nenhum lead sem origem. Os antigos sem origem ficam como "Não informada".
- Nenhum excedente cobrado sem franquia configurada. Fatura paga por fora é conciliada, sem cobrar duas vezes.
- Todo evento do funil auditável. Tempo até o primeiro atendimento medido.
- Permissões testadas por cargo. Exportação completa dos dados do cliente.

## Ordem proposta

1. **Venda com responsáveis.** Já aprovada, é pequena, e a conversão "Compra" da captação sai dela.
2. **Captação A: formulário que vira card.** Página/Campanha, formulário por link ou dentro de um site,
   consentimento, origem completa (UTMs e IDs de clique, primeiro e último contato), juntar repetidos.
3. **Captação B: distribuição.** Pontuação, roleta por horário, carga e região, e aviso de lead sem atendimento.
4. **Captação C: Meta.** Formulários de anúncio e envio de conversões (CAPI), com registro e reenvio.
5. **Captação D: landing pages, clique para WhatsApp e painel de tráfego.** Inclui a terceira entrega aprovada:
   clientes ativos e botão para a BM.
6. Conversas; depois automações e IA; depois agendamentos, campanhas, financeiro e plataforma.
   Exportar e apagar dados (LGPD) entra antes do primeiro cliente real.

As partes 1 a 3 não dependem de conta externa. A 4 depende da Meta e o painel de tráfego, também do Google e do TikTok.

## Pontos de atenção

- **Contrato da GrowTalks:** conferir com o advogado se a licença da SOE Sales permite fazer um produto parecido.
- **Aquecimento de chips e ritmo para evitar bloqueio:** contrariam as regras do WhatsApp e podem derrubar o número do
  cliente. Proposta: disparo em massa só pela API oficial, para quem autorizou, e com descadastro.
- **Fluxos, cadências e disparos** precisam de um serviço ligado o tempo todo. A escolha dele vem antes da fase 4.
- **Dados enviados à Meta:** só com consentimento registrado e com os dados pessoais embaralhados (hash).
