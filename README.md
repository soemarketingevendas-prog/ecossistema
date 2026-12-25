# Ecossistema

Sistema único das cinco empresas do grupo: Via Direta, SOE, SOE Sales, Studio UFO e ViagemAds.
Tudo fica neste repositório, dividido por área. Não criar repositórios paralelos.

## Mapa das pastas

| Pasta | O que guarda |
| --- | --- |
| `src/modulos/base/` | Capa e o que é comum a todas as empresas |
| `src/modulos/crm/` | Pipeline, Inbox, contatos, tarefas, ligações, relatórios e conexões |
| `src/modulos/aulas/` | Via Direta: instrutores e aulas |
| `src/integracoes/` | Serviços de fora, como o WhatsApp (ainda sem ligação com as telas) |
| `src/integrations/supabase/` | Ligação com o banco (gerada, não editar à mão) |
| `src/routes/` | Endereços das páginas: é onde as áreas se encontram |
| `src/marcas/` | Logo e cores de cada empresa: para trocar, é só aqui |
| `src/components/` | Menu e peças usadas por todas as áreas |
| `src/lib/` | Regras comuns: acesso, datas, nomes e gravação |
| `src/demonstracao/` | Dados fictícios do modo demonstração |

Como tudo funciona, versões e como voltar atrás: [docs/MANUAL.md](docs/MANUAL.md).

Dentro de cada módulo: `dados/` busca e grava, `regras/` decide, `telas/` mostra e `testes/` confere.

Área nova (agenda, financeiro, propostas) entra como pasta em `src/modulos/`.
As empresas usam os mesmos módulos; não há uma pasta por empresa.

## Pedido inicial (histórico)

Build "Ecossistema", an internal web portal in Brazilian Portuguese. It will hold five brands in one base (Via Direta, SOE, SOE Sales, Studio UFO, ViagemAds). This first stage builds only the base and part of Via Direta. Be economical: no landing page, no generated images, no extra features, no long explanations.

1. DATABASE (do this first)
Enable the Cloud database and email + password sign-in WITH email confirmation required. Apply the attached banco-ecossistema-v1.sql as the first migration, exactly as written: tables, functions, triggers and row-level security were already tested. It assumes Supabase (auth.uid(), auth.users, role authenticated). If something in this stack differs, change only the lookup of the signed-in user in meu_email(), and tell me. Never loosen a policy, never add a policy with "true", never add an open sign-up trigger, and never use the service role key in the browser. Do not insert example people.

2. ACCESS
There is no open registration. A person only gets in if the table "acessos" has an active row for their confirmed email; that table defines the brand and the profile (super, admin, comercial, suporte, financeiro, instrutor, aluno). Sign-in page: entrar, criar senha (sign-up), esqueci a senha. A signed-in person with no row in "acessos" sees only "Seu acesso ainda não foi liberado. Fale com o administrador." and a sair button. The database already enforces all of this; the interface only mirrors it by hiding menus.

3. SHELL
Left sidebar with the brand logo, a brand switcher that shows only the brands the person can access, and the person's profile and sair at the bottom. On phones the sidebar becomes a drawer. SOE, SOE Sales, Studio UFO and ViagemAds open a simple page saying "Módulo em preparação". Use the attached screenshot as the visual reference (ignore its top gray bar, which is only a mock-up control) and the attached white logo on the dark sidebar. Colors: navy #101C32, turquoise #59E1CE with navy text on it, page background #F4F4F2, white cards with thin borders, Inter font, no gradients.

4. VIA DIRETA SCREENS IN THIS STAGE
a) Painel: counts of leads by stage, instructors approved, instructors with pending items, contacts due today. Real data only, with friendly empty states.
b) Funil comercial, two tabs. Alunos: columns by leads.etapa, a form to add a lead (nome, WhatsApp, e-mail, cidade, bairro, categoria A/B/A+B, câmbio, modelos preferidos, horários, origem, licença de aprendizagem), "Assumir lead" (sets responsavel to my email), move stage, próximo contato, notes in lead_historico. Moving to "perdido" asks for the reason. The stages aguardando_pagamento, pago and em_aulas are set only by database functions, so do not offer them. Instrutores: columns by instrutores.etapa.
c) Encontrar instrutor: choose a student; cidade, categoria, câmbio and bairro come pre-filled from the lead; call buscar_instrutores(). Cards with initials or photo, name, neighborhood, rating, vehicles. "Ver agenda" shows the next 7 days combining disponibilidade with agenda_ocupada(): only livre or ocupado, never the reason. If nobody is found, a button "Registrar procura" inserts into procura_sem_instrutor.
d) Cadastro de instrutor (admin and suporte edit; comercial only views and adds): personal data in instrutor_contato, documents with expiry date and "conferido", vehicles, weekly availability, entrevista e aula de teste. A checklist reads pendencias_instrutor() and shows what is missing in plain words. Only admin sees "Aprovar", which sets etapa to aprovado; show the database error message as a toast if it refuses. The Pix key is visible only to admin and financeiro. For now, "arquivo" is a text field; file upload comes later.
e) Acessos (super and admin): list, add and deactivate rows of acessos. When the profile is instrutor or aluno, pick the related record.

RULES FOR TEXT: Via Direta is a sales center that connects students and independent instructors. Never call it autoescola and never write "matrícula". Plain, short Brazilian Portuguese, dates as dd/mm/aaaa, time zone America/Sao_Paulo. Do not show phone numbers of students to instructors or of instructors to students. Database errors raised in Portuguese should be shown to the user as they are.

Menu items for later stages (Nova venda, Agenda, Aulas e validação, Repasses, Financeiro) must not appear yet. Do not publish the app.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f3b67bcd-7dbe-4320-97cc-42db2ec8663a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
