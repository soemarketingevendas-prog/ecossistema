# Linhas do projeto ROTA

Um lugar só para saber em que pé está cada frente. Reúne o que estava espalhado nas conversas
Rota, Agente Estruturador, Integrações (API e META), FrontEnd e na conversa do CRM.
Situação em 26/12/2026.

**Como usar:** toda atividade, mudança ou melhoria diz a qual linha pertence e atualiza a linha
aqui, na mesma entrega. O detalhe do que falta fica em [PENDENCIAS.md](PENDENCIAS.md); o que cada
tela faz, em [MANUAL.md](MANUAL.md); quem cuida de cada pasta, em [ROTA.md](ROTA.md).

## Onde está cada versão

| Lugar                              | Versão                | Observação                                    |
| ---------------------------------- | --------------------- | --------------------------------------------- |
| Site de produção (ramo `producao`) | 0.10.0                | Banco `rota-producao`. Pede login.            |
| Site de teste (ramo `teste`)       | 0.11.0                | Banco de teste, só dados inventados.          |
| `main`                             | antigo                | Parado até o GitHub ser desligado no Lovable. |
| Ramo `base-crm`                    | 0.11.0 + cópia do CRM | Só no GitHub; ainda não entrou no `teste`.    |

Caminho de toda novidade: ramo próprio → `teste` → o Neto olha → `producao` só com o sim dele.
Banco sempre antes da tela.

## As linhas

### 1. Portal: grupo, empresas, acessos e registros

- **Onde:** `src/modulos/base/`, `src/lib/acesso.tsx`, `src/components/app-sidebar.tsx`,
  `src/routes/`, `banco/07` a `19`.
- **Pronto:** sete empresas com cor e logo; página inicial por cargo; cargos e setores; cargos
  criados pela direção; departamentos por pessoa ("só ver" ou "ver e mexer"); Implantador com
  domínio total; página Registros (atividades e erros).
- **No teste, esperando o sim:** 0.11.0, que separa o menu do grupo do menu de cada empresa.
- **Decidido:** só o Diretor do grupo cadastra Sócio e outro admin; o admin cadastra o resto da
  empresa dele; Sócio tem poder de diretor; Financeiro não tem, vê só o que for liberado.
- **Em aberto:** confirmar que admin e Sócio podem cadastrar o Financeiro (hoje podem).

### 2. Via Direta (urgente)

- **Onde:** `src/modulos/aulas/`, `banco/01`, `02`, `10`.
- **Pronto:** painel, aulas, agenda por situação, busca por bairro, remarcação e cancelamento com
  regras, repasse com dupla validação.
- **Falta:** venda com quantidade livre de aulas e preço por faixa (só desenho, não aprovado);
  cadastro do instrutor por convite, documentos e termos; códigos de início e fim de aula;
  pagamento pelo Asaas (parado até existir a conta).
- **Em aberto:** prazo do cartão e parcelas; revisão de advogado nos termos.

### 3. CRM das empresas

- **Onde hoje:** `src/modulos/crm/` (funil, contatos, clientes, tarefas, agenda comercial,
  indicadores). Telas simples, ainda sem fluxos, automações nem campanhas.
- **Base nova:** `base-crm/vb-solution/`, cópia do VB Solution CRM comprado pelo Neto. Fica como
  veio; o que for aproveitado é portado para a ROTA com o visual da SOE Sales.
- **O que a base traz:** WhatsApp oficial e por QR Code, Instagram, Facebook, Telegram, SMS, voz,
  e-mail, fluxos de chatbot, campanhas, agentes de IA, funil, tarefas, agenda, planos e
  white-label. **Não traz:** formulário de anúncio da Meta virando card, nem webchat.
- **Plano:** começa na SOE Sales; depois é liberado por módulos (fluxo, chatbot, IA, funil e
  outros) às empresas do grupo e a clientes de fora. A Via Direta usa só parte (funil e
  acompanhamento).
- **Em aberto:** como o motor roda (ele precisa de servidor próprio; ver "Decisões pendentes").
- **Roteiro combinado:** 1) grupo e empresa separados (feito, no teste); 2) indicadores; 3) CRM na SOE Sales; 4) clientes, licenças e onboarding; 5) agenda com Google Meet.

### 4. Conexões e integrações

- **Onde:** `src/integracoes/whatsapp/`, `supabase/functions/whatsapp/`, `banco/05`.
- **Pronto no teste:** serviço do WhatsApp pela Orkesio (conectar por QR Code, receber, enviar,
  arquivos). Nunca foi testado com número real.
- **Travado em:** quatro segredos que só o Neto pode colar no Supabase de teste
  (`ORKESIO_URL`, `ORKESIO_ADMIN_TOKEN`, `WHATSAPP_CONTA_EMAIL`, `WHATSAPP_CONTA_SENHA`).
- **Atenção:** o token de administrador da Orkesio e o de uma inbox foram colados numa conversa.
  Trocar os dois antes de usar.
- **Depois:** marcar lida, reagir, editar e apagar; recuperar avisos perdidos; apagar arquivos
  (LGPD); Meta (página, formulários de anúncio, Instagram); Google Agenda e Meet; Asaas.

### 5. Visual e telas

- **Onde:** `src/marcas/`, `src/components/`, `src/assets/`, `src/modulos/*/telas/`.
- **Quem faz:** Antigravity, em ramo próprio; Claude revisa antes de juntar.
- **Pronto:** cores medidas dos Instagrams das sete marcas; nome ROTA nas telas.
- **Falta:** logos originais de Studio UFO, SOE, ElevAuto e Elevare; logo da ROTA; visual da
  SOE Sales aplicado ao CRM.

### 6. Ambientes e segurança

- **Onde:** Vercel (projeto `ecossistema`), Supabase de teste e `rota-producao`, pasta `banco/`.
- **Falta, com o Neto:** criar a senha do diretor na produção; cópia de segurança do banco de
  produção; envio de e-mail do site; desligar o GitHub no Lovable; plano comercial da Vercel.
- **Regra:** arquivos `04`, `09`, `11`, `14` e `18` do banco são dados inventados e nunca vão
  para a produção.

### 7. Equipe e documentos

- **Onde:** `docs/`, `AGENTS.md`, `.claude/agents/`.
- **Pronto:** divisão em doze agentes (`/rota`), mapa de donos das pastas, resumo diário em PDF
  às 19h.
- **A seguir, depois do CRM:** entrada do cliente (onboarding), tráfego, Universidade.

## Decisões pendentes do Neto

1. Liberar a 0.11.0 (menu por grupo e empresa) para a produção.
2. Como o motor do CRM vai rodar: ele precisa de um servidor ligado o tempo todo, e o Supabase
   guarda só o banco.
3. Juntar o ramo `base-crm` ao `teste`.
4. Colar os quatro segredos do WhatsApp e trocar os tokens expostos.
5. Criar a senha do diretor na produção e configurar a cópia de segurança.
6. Aprovar ou ajustar a venda com quantidade livre da Via Direta.
