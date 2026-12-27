# Funil do CRM (0.12.0)

Aprovado pelo Neto em 27/12/2026. Primeiro módulo do CRM próprio, reescrito dentro da ROTA.

## Para quê

A equipe comercial trabalhar o funil na ROTA com o que usa hoje na SOE Sales. Começa na SOE Sales e
vale para toda empresa com o módulo de CRM. A Via Direta continua com o funil dela.

## O que entra

1. **Configurar:** funil (criar, nome, etapas, ordem, apagar), checklist, produtos e campos próprios.
2. **Card:** título, prioridade, responsável, produtos, campos próprios, checklist, tarefas do card e
   histórico com data e autor.
3. **Quadro:** prioridade, próxima tarefa e tempo na etapa no cartão; filtro por prioridade e por
   atrasados; ver em lista.
4. **Outro funil:** card aberto passa e leva o histórico. Card ganho continua ganho no funil dele e
   abre uma oportunidade nova no outro, para não apagar a venda dos indicadores.

## Regras (já no banco, ensaiadas com `01` a `19`; nenhuma mudança de banco)

- Configura: direção e gestor de CRM. Vendedor só muda o card dele. Gestor comercial muda todos e
  troca o responsável, mas não configura.
- Checklist incompleto impede marcar como ganho.
- O banco recusa trocar de funil um card com checklist marcado: a tela desmarca antes, avisando.
- O valor é a soma dos produtos quando há produtos; sem eles, é digitado. `funis.valor_por_produtos`
  fica desligado: ligado, zeraria os cards sem produto na primeira mudança.
- Trocar o responsável muda o contato e o card, como na Via Direta.

## Fora

Automações por etapa, lead da Meta virando card, replicar para clientes, cor por etapa, "Encerrado".

## Caminhos considerados

- **Reaproveitar o quadro e o editor da ROTA e ligar o que o banco já guarda (escolhido).**
- Portar o quadro do VB Solution: mais simples que o nosso e em outra tecnologia.
