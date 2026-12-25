# Manual técnico do Ecossistema

Atualizado a cada entrega. O mapa das pastas está no [README](../README.md).

## Marcas: logo e cores

Logo e paleta atuais são **provisórias**. Tudo o que é de marca fica em `src/marcas/`:

| Arquivo | O que guarda |
| --- | --- |
| `temas.css` | As seis cores de cada empresa e do grupo |
| `index.ts` | Logo, selo, frase e ordem das empresas |
| `paleta.ts` | Cores de etapas e etiquetas, iguais em todas as empresas |

**Trocar uma cor:** mude o bloco da empresa em `temas.css`.

**Trocar uma logo:** substitua o arquivo em `src/assets/marcas/`. Se a nova logo não for toda
branca e sem fundo, tire o `branca: true` dela em `index.ts` e confira `--marca-logo`.

**Empresa nova:** um bloco em `temas.css` e uma linha em `index.ts`. Sem isso, ela aparece com o
nome escrito e as cores do grupo.

**Como funciona:** a página recebe o atributo `data-marca` com a empresa aberta, e as cores
padrão das telas (`bg-primary`, `bg-sidebar` etc.) acompanham. Um cartão também pode receber
`data-marca` para usar as cores de outra empresa.

As telas não podem ter hexadecimal nem importar logo direto: `src/marcas/marcas.test.ts` barra
isso e também confere o contraste. As colunas de cor que existem no banco não são usadas.

## O que cada empresa mostra

Os módulos ligados vêm do banco (`minhas_empresas()`), e o menu segue `temModulo()` e `pode()`.
Isso só esconde menus: quem protege os dados é o banco.

## Versão e como voltar atrás

A versão fica no `package.json` e aparece no rodapé do menu e na tela de entrada.

- **Desfazer uma entrega:** reverta no GitHub a junção daquela entrega. Nunca apague histórico.
- **Só o visual da 0.2.0:** defina `VITE_TEMA_UNICO=1` na Vercel e publique de novo. Todas as
  empresas voltam às cores da Via Direta.

## Banco de teste

O passo a passo, os arquivos e a prova das regras estão em [banco/README.md](../banco/README.md).
O prazo e a cobrança por cancelamento ficam em **Aulas e validação > Regras de cancelamento**, só para
o administrador.

## O que ainda é simulado

- WhatsApp, QR Code e ligações da SOE Sales (Orkesio): sem ligação com o serviço.
- Pagamentos: registrados à mão, sem Asaas.
- No modo demonstração, todos os dados são fictícios.

## Ver como outro perfil (só na demonstração)

Ponha `?perfil=` no fim do endereço: `super`, `admin`, `comercial`, `suporte`, `financeiro`,
`instrutor` ou `aluno`. Exemplo: `/inicio?perfil=instrutor`. Vale até fechar a aba.

O que falta para o sistema operar está em [PENDENCIAS.md](PENDENCIAS.md).

# Histórico

## 0.5.0 (25/12/2026)

- Banco de teste no Supabase, com sete perfis e dados fictícios. A 0.4.0 é a do WhatsApp.
- Aluno pede outro horário; instrutor ou central aceita ou recusa.
- Prazo para cancelar e remarcar e cobrança da aula configuráveis; central pode aceitar a justificativa.
- O banco recusa repasse sem a validação dos dois lados.

## 0.3.0 (25/12/2026)

- Busca de instrutor por bairro, com botão para ampliar para a cidade, e por disponibilidade.
- Agenda com cor e nome para cada situação da aula, e legenda.
- Repasses mostram quem validou cada aula. Sem o sim dos dois lados, a tela não deixa aprovar.
- Venda sem preço por aula. Teste barra as palavras proibidas na Via Direta.
- Demonstração pode ser vista como aluno, instrutor e equipe.

## 0.2.0 (25/12/2026)

- Cada empresa passa a ter as próprias cores e logo; antes todas usavam as da Via Direta.
- Cores e logos num lugar só, com teste que impede de espalhar de novo.
- Versão na tela e este manual.

## 0.1.0

- Via Direta (funil, instrutores, agenda, vendas, aulas e repasses), CRM da SOE Sales e página
  inicial.
