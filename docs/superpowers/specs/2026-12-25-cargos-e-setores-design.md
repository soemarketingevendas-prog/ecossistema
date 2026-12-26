# Cargos e setores, do vendedor à diretoria

Desenho para aprovação do Neto, 25/12/2026. Vem antes da
entrada do cliente, que precisa saber quem é o CS, o treinador e o gestor de tráfego de cada empresa.

## Para quê

Cada pessoa entra e vê o painel da função dela, só nas empresas em que foi cadastrada. A direção vê tudo e
libera acessos. O supervisor vê o setor inteiro. O parceiro de fora vê só os totais que a direção escolher,
até a data combinada.

## Cargos

| Nível | Cargo | Situação | Setor | Departamentos no Início |
| --- | --- | --- | --- | --- |
| Direção | Diretor do grupo | Já existe | Todos | Todos |
| Direção | Diretor da empresa | Já existe | Todos | Todos, menos Implantação |
| Direção | Sócio | **Novo** | Todos | Os do Diretor da empresa |
| Direção | Financeiro | **Muda** | Todos | Os do Diretor da empresa, com Financeiro em primeiro |
| Setor | Gestor comercial | Já existe | Comercial | Comercial (time todo), Operação |
| Setor | Supervisor de setor | **Novo** | Um ou mais, escolhidos no cadastro | Os dos setores dele, com o time todo |
| Operação | Executivo comercial | Já existe | Comercial | Comercial, só o que é dele |
| Operação | Sucesso do cliente (CS) | **Novo** | Sucesso do cliente | Sucesso do cliente |
| Operação | Suporte | Muda o nome ("Atendimento e CS") | Atendimento | Atendimento, Operação |
| Operação | Implantador | Já existe | Implantação | Implantação |
| Operação | Gestor de tráfego | Já existe | Marketing e tráfego | Marketing e tráfego, só totais |
| Operação | Social media | **Novo** | Marketing e tráfego | Marketing e tráfego, só totais |
| Operação | Treinador comercial | **Novo** | Treinamento | Treinamento |
| Operação | Estrategista | Já existe | Comercial e Marketing | Comercial e Marketing e tráfego, só totais |
| Parceiro | Consultor externo | **Muda** | Escolhidos no cadastro | Os escolhidos, só totais e sem dinheiro |

Instrutor e aluno não mudam. Quem tem dois cargos soma os dois. O cargo vale por empresa: a mesma pessoa pode
ser CS numa e Suporte em outra. A exceção é o Implantador, que continua valendo para todas. O contrato, que hoje é do Luan, fica com o cargo Financeiro: não há cargo Administrativo.

## Regras

1. **Direção.** Sócio e Financeiro podem tudo o que o Diretor da empresa pode, inclusive liberar acessos, mas só
   nas empresas em que foram cadastrados e só em empresa do grupo. Em empresa cliente, o Financeiro continua como hoje.
2. **Quem libera quem.** Só o Diretor do grupo cadastra, muda ou desativa Diretor, Sócio e Financeiro de empresa
   do grupo, e também o Implantador, que alcança todas as empresas. Os três cadastram os outros cargos nas
   empresas deles e não podem criar nem mudar acesso no próprio e-mail; hoje o banco deixa, e isso será fechado.
   O Diretor do grupo continua podendo mudar o próprio. Gestor e supervisor não liberam acesso. Em empresa
   cliente, o administrador continua cadastrando o Financeiro dele.
3. **Supervisor.** Vê e faz o que os cargos do setor fazem e cuida das tarefas e reuniões de todo o setor.
   Ficam de fora as de quem é da direção e as de quem também tem cargo em setor que ele não supervisiona,
   para não abrir o que é de outra área. O de Marketing não ganha os totais de vendas do Estrategista.
   Pode escolher Atendimento, Sucesso do cliente, Marketing e tráfego e Treinamento. Comercial já tem o Gestor
   comercial. Implantação fica fora: o Implantador já vê todos os clientes.
4. **CS.** Vê todos os que já compraram naquela empresa, não só uma carteira dele: nome, telefone, e-mail,
   cidade e data da primeira compra. O banco entrega só esses campos, sem valores nem observações, e o CS não
   muda o cadastro. Não vê leads em negociação. Cria as próprias tarefas e reuniões, ligadas ao cliente ou não.
5. **Social media, tráfego e treinador.** Cuidam das próprias tarefas e reuniões, sem ligação com contato nesta
   entrega. Não abrem Contatos nem Pipeline.
6. **Consultor externo.** Escolhem-se um ou dois departamentos: Comercial e Marketing e tráfego. São os que já têm
   totais protegidos. Não recebe nome, telefone nem faturamento. Origem de lead é texto
   livre: para ele, a que tiver menos de cinco contatos vira "Outras". A data final continua obrigatória. Consultor já
   cadastrado sem departamento continua vendo só o aviso.
7. **Empresas clientes** não recebem os cargos novos. O banco recusa, não só a tela.
8. O banco decide tudo; o menu só acompanha. Liberar ou mudar acesso fica no registro de auditoria que já existe.

## Números novos no Início

"Do setor" quer dizer: o responsável tem um cargo daquele setor naquela empresa. Quem é da operação vê só as
próprias tarefas e reuniões; o supervisor vê as do setor, pela regra 3, e a direção, todas as do setor. Os números
de clientes são da empresa inteira.

| Departamento | Número | Conta |
| --- | --- | --- |
| Sucesso do cliente | Clientes novos | Primeira compra no período. Compra segue a conta de Venda da página inicial |
| | Clientes sem contato | Agora: clientes sem anotação, tarefa concluída nem reunião realizada há 30 dias |
| | Reuniões, tarefas abertas | Do setor: reuniões no período; tarefas não concluídas agora |
| | Clientes em entrada | "Ainda não ligado", até o painel de entrada do cliente |
| Treinamento | Reuniões, tarefas abertas | Do setor, com a mesma conta |
| | Treinamentos em andamento | "Ainda não ligado", até o painel de entrada do cliente |
| Marketing e tráfego | Tarefas abertas | Do setor. Origem dos leads continua como está |

A direção também passa a ver Sucesso do cliente e Treinamento. Clicar no número abre a lista, como hoje;
a lista de clientes do CS não traz valores.

## Cadastro

A tela Acessos continua a mesma: e-mail, cargo e empresas. Os cargos aparecem em grupos: Direção, Setor,
Operação, Parceiro. O setor vem do cargo; só aparece para escolher quando o cargo é Supervisor ou Consultor.

```
E-mail     carol@exemplo.com
Cargo      Supervisor de setor
Setores    [x] Sucesso do cliente  [ ] Atendimento  [ ] Marketing e tráfego  [ ] Treinamento
Empresas   [x] SOE  [x] SOE Sales  [ ] ViagemAds  [ ] Studio UFO  [ ] Via Direta
```

Os setores valem para todas as empresas marcadas; se forem diferentes por empresa, são dois cadastros. Quem
pode mudar o acesso também muda os setores depois. A lista mostra os setores ao lado do cargo.

## O que muda para quem já está cadastrado

- Todo Financeiro de empresa do grupo ganha poder de direção assim que a mudança entrar. Antes de ir para um
  banco com contas reais, a lista deles é conferida com o Neto.
- Todo "Atendimento e CS" vira Suporte, com o mesmo acesso. Quem for CS precisa ser cadastrado como CS e, se não
  fizer suporte, ter o cargo antigo desativado; senão continua vendo os leads.

## Caminhos considerados

1. **Cargos fixos, com setores só para supervisor e consultor (escolhido).** Aproveita a proteção que já existe
   e foi testada, e o cadastro continua simples. Um cargo totalmente novo pede uma mudança no sistema.
2. Quadro livre, em que a direção marca cada permissão de cada pessoa: flexível, mas refaz toda a proteção do
   banco e facilita liberar algo sem querer.
3. Usar os setores das conversas como setores da empresa: já existem, mas servem só para distribuir mensagens;
   mudar um atendente de fila mudaria o que ele vê no sistema.

## Entrega e conferência

- SQL novo em `banco/`, em arquivos próprios, com os cargos separados das regras e contas fictícias à parte.
  Só vai para o Supabase de teste com o sim do Neto; nada no `main`.
- Antigravity faz telas e menu; Claude faz dados, regras e banco.
- Provar no banco, com uma conta por cargo: sócio e financeiro agem como diretor só na própria empresa;
  nenhum deles cria nem muda alguém da direção; financeiro de empresa cliente não ganha nada; CS não lê lead
  nem valor; supervisor não passa do setor nem da empresa e não lê tarefa da
  direção; diretor não cria acesso no próprio e-mail nem Implantador; empresa cliente não cadastra cargo novo; consultor não recebe faturamento nem nomes e perde
  o acesso no vencimento.
- Provar na tela: cada cargo da tabela abre os departamentos certos, no computador e no celular.

## Fora daqui

Entrada do cliente, contrato, assinatura e cobrança; anúncios; metas; conversas para o CS; departamentos
Financeiro, Operação e Atendimento para o consultor; criar cargos pela tela.

## Fica com quem constrói

Nomes internos, formato da coluna de setores e quais funções do banco mudar, desde que as regras acima passem na conferência.
