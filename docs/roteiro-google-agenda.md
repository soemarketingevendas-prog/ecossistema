# Roteiro: criar o projeto do grupo no Google

Serve para a parte 2 da agenda (Google Agenda e Meet). Leva uns 20 minutos. Conferido na documentação do Google em
01/01/2027; os nomes dos botões podem mudar um pouco.

Use uma conta Google do grupo, não uma pessoal: quem cria o projeto é o dono dele.

## Situação em 01/01/2027

Os passos 1 a 5 e a criação da chave (passo 6, itens 1 a 4) já foram feitos: projeto `ROTA Agenda`, aplicativo `ROTA`
em teste, cliente `ROTA teste`. O único testador por enquanto é a conta do grupo. **Falta só o passo 6, itens 5 e 6:**
colar os dois códigos no Supabase. Isso é sempre feito por uma pessoa, nunca pelo assistente.

Se a janela com a chave secreta foi fechada: em **Clientes**, abra `ROTA teste` e use **Adicionar chave secreta**.

## Antes de começar

- Nada aqui tem custo. Se o Google pedir cartão ou "ativar faturamento", pare e me avise.
- No fim você terá dois códigos: o **ID do cliente** e a **chave secreta**. Os dois vão só no Supabase (passo 6).
  Não cole no chat, em e-mail nem em arquivo do projeto.

## 1. Criar o projeto

1. Abra `console.cloud.google.com` e entre com a conta do grupo.
2. No topo, clique no seletor de projeto e em **Novo projeto**.
3. Nome: `ROTA Agenda`. Clique em **Criar** e depois selecione o projeto criado.

## 2. Ligar o Google Agenda ao projeto

1. No menu, vá em **APIs e serviços** e depois **Biblioteca**.
2. Procure **Google Calendar API**, abra e clique em **Ativar**.

## 3. Tela de consentimento (o que a pessoa vê ao autorizar)

No menu, abra **Google Auth Platform** e clique em **Começar**.

1. **Nome do app:** `ROTA`. **E-mail de suporte:** o e-mail do grupo.
2. **Público:** escolha **Externo**. (O "Interno" só serve se todas as pessoas, inclusive clientes, forem da mesma
   conta Google Workspace, o que não é o nosso caso.)
3. **Contato:** o e-mail do grupo. Aceite a política de dados do Google e clique em **Criar**.

## 4. Dizer o que o sistema pode acessar

1. Em **Google Auth Platform**, abra **Acesso a dados** e clique em **Adicionar ou remover escopos**.
2. Marque estes três: `openid`, `.../auth/userinfo.email` (para o sistema saber qual conta foi ligada) e
   `.../auth/calendar.events` (ver e editar eventos das agendas).
3. Clique em **Atualizar** e depois em **Salvar**.

Não marque mais nada. Quanto menos acesso, mais simples a aprovação do Google depois.

## 5. Quem pode testar

1. Abra **Público**. A situação deve estar como **Em teste**. Deixe assim por enquanto.
2. Em **Usuários de teste**, clique em **Adicionar usuários** e coloque o e-mail Google de cada pessoa que vai
   testar (você, Matias e quem mais for validar). O limite é de 100 pessoas.

## 6. Criar a chave e guardar no Supabase

1. Abra **Clientes** e clique em **Criar cliente**.
2. **Tipo de aplicativo:** Aplicativo da Web. **Nome:** `ROTA teste`.
3. Em **URIs de redirecionamento autorizados**, clique em **Adicionar URI** e cole:
   `https://qitjjroeuhiqxpyzfcnv.supabase.co/functions/v1/google-agenda`
4. Clique em **Criar**. Aparece uma janela com o **ID do cliente** e a **chave secreta**. Deixe essa janela aberta:
   a chave secreta só aparece inteira nesse momento. Se fechar sem copiar, crie outra chave.
5. Em outra aba, abra o Supabase, projeto de teste, **Edge Functions**, **Secrets**, e crie dois segredos:
   - `GOOGLE_CLIENT_ID` com o ID do cliente
   - `GOOGLE_CLIENT_SECRET` com a chave secreta
6. Salve. Não precisa publicar nada de novo: em até um minuto o botão **Ligar Google Agenda** aparece na tela da
   Agenda do site de teste. Ninguém precisa ver os valores.

## O que esperar enquanto estiver "Em teste"

- Só os e-mails da lista do passo 5 conseguem autorizar.
- Ao autorizar, o Google mostra um aviso de que o app não foi verificado. É esperado: clique em **Continuar**.
- A autorização de cada pessoa cai a cada 7 dias, e ela precisa clicar em "Ligar Google Agenda" de novo.

Isso basta para validar. Para o uso de verdade é preciso **publicar** o app e pedir a **verificação** do Google, que
tira o aviso e o prazo de 7 dias.

## Depois: publicar e verificar (não fazer agora)

Recomendo deixar para quando o portal de produção tiver endereço próprio, porque o Google exige:

- um site no domínio do grupo, com a propriedade do domínio comprovada;
- uma página de política de privacidade nesse domínio;
- uma explicação de por que o sistema precisa mexer na agenda, e costuma pedir um vídeo curto mostrando o uso.

A análise leva de alguns dias a algumas semanas. Quem autorizou durante o teste precisa autorizar mais uma vez
depois da publicação. Nessa hora também se cria uma segunda chave (`ROTA produção`) com o endereço do Supabase de
produção.

## Fontes

- https://support.google.com/cloud/answer/15544987 (primeiros passos no Google Auth Platform)
- https://support.google.com/cloud/answer/15549945 (público, usuários de teste, prazo de 7 dias)
- https://support.google.com/cloud/answer/15549257 (clientes e chaves)
- https://developers.google.com/workspace/calendar/api/auth (acessos do Google Agenda e verificação)
- https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification
