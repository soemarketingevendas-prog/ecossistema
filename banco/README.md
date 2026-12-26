# Banco de teste (Supabase)

Projeto `supabase-teal-island`, plano grátis, só com dados fictícios. Não é o banco do Lovable.

| Arquivo                       | O que faz                                                                                           |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| `01-base-v3.sql`              | A base v3 do Neto, para um banco vazio                                                              |
| `02-regras-do-aluno.sql`      | Prazo e taxa configuráveis, pedido de remarcação e trava do repasse                                 |
| `03-crm-telas.sql`            | Ligações e tipo de uso do canal, que as telas do CRM já leem                                        |
| `04-dados-ficticios.sql`      | Pessoas, aulas e repasses inventados. Nunca rodar em banco real                                     |
| `05-whatsapp.sql`             | O que o serviço do WhatsApp usa: conta técnica, envio sem repetição e espaço de arquivos            |
| `06-reunioes.sql`             | Reuniões da agenda comercial: cada um vê as suas, o administrador vê todas                          |
| `07-cargos.sql`               | Os quatro cargos novos. Rode **sozinho**, antes do `08`: juntos, o banco recusa                     |
| `08-regras-dos-cargos.sql`    | O que cada cargo novo vê e muda. Precisa do `06-reunioes.sql`, que cria a tabela da agenda          |
| `09-cargos-ficticios.sql`     | Uma pessoa inventada por cargo novo. Nunca rodar em banco real                                      |
| `10-totais.sql`               | Contagens para tráfego e estrategista, sem nome nem telefone                                        |
| `11-implantacao-ficticia.sql` | O Implantador e duas empresas clientes inventadas. Nunca rodar em banco real                        |
| `12-cargos-de-setor.sql`      | Sócio, supervisor, CS, social media e treinador. Rode **sozinho**, antes do `13`                    |
| `13-regras-dos-setores.sql`   | O que cada um deles vê, quem libera quem, e o Financeiro com poder de direção nas empresas do grupo |
| `14-setores-ficticios.sql`    | Uma pessoa inventada por cargo do `12`. Nunca rodar em banco real                                   |

Rode na ordem. Mudança nova vira um arquivo novo: não edite um que já rodou.

## Testar no computador

Crie `.env.local` na raiz (o Git ignora) com `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e
`VITE_TESTE_SENHA`. Rode `npm run dev` e abra `/auth`: aparece um botão por perfil. Esses botões não
existem no site publicado.

## Site de teste

A branch `teste` publica na Vercel usando este banco: entra com e-mail (`<perfil>@teste.example`) e a
senha de teste. Quem decide é a variável `VITE_DEMONSTRACAO=0`, cadastrada na Vercel para essa branch
e para a `producao`. Sem ela, a montagem usa a demonstração.

## Banco de produção

Projeto `rota-producao` (São Paulo), usado só pela branch `producao`. Recebeu os arquivos 01, 02, 03, 05, 06,
07, 08 e 10 em 26/12/2026. Os fictícios (04, 09 e 11) e o `conferir.mjs` nunca rodam nele. Arquivo novo entra
primeiro no banco de teste e depois aqui, antes de publicar a tela que precisa dele.

`node banco/conferir.mjs` entra como cada perfil e prova as regras no banco de verdade.

O login Comercial também entra na SOE Sales, para testar o CRM como vendedor. Num banco novo, rode depois do `04`:

```sql
insert into public.acessos(email, perfil, empresa_id)
values ('comercial@teste.example', 'comercial', 'soe-sales') on conflict do nothing;
```

## Conta técnica do WhatsApp

Depois do `05`, crie em **Authentication > Users** um usuário só para o serviço, com senha própria e e-mail
confirmado. Não dê a ele nenhum acesso de equipe. Depois rode, trocando o e-mail:

```sql
insert into public.contas_servidor(usuario_id, uso)
select id, 'whatsapp' from auth.users where email = 'EMAIL_DA_CONTA_TECNICA';
```

Para desligar na hora: `update public.contas_servidor set ativa = false;`

## Chaves

A chave `publishable` pode ficar no navegador: quem protege são as regras de acesso. Chave do Asaas, do
Orkesio e a `secret` do Supabase ficam só em **Edge Functions > Secrets**, no painel do Supabase.
