# Hierarquia, cargos criados pela direção e Registros

Aprovado pelo Neto em 26/12/2026. Muda partes do desenho de 25/12 (Financeiro com poder de direção e "criar cargos pela tela" fora).

## Regras

1. **Níveis.** Diretoria (Diretor do grupo, Diretor da empresa, Sócio), Coordenadores e Gestores, Equipe.
2. **Financeiro** deixa de agir como direção. Vê e mexe no financeiro. Qualquer diretor da empresa libera.
3. **Implantador** vê e mexe em tudo nas empresas do grupo. Não cadastra nem muda acesso nelas. Em empresa cliente,
   continua precisando da liberação com prazo para abrir contatos e conversas.
4. **Coordenador de área** (o antigo Supervisor) ganha Operação e Tecnologia. Tecnologia configura funis, etiquetas,
   canais e módulos de uma empresa, sem o alcance do Implantador. Operação e Atendimento abrem hoje as mesmas telas.
5. **Cargo novo.** Só o Diretor do grupo cria, muda e desativa. Tem nome, nível (gestor ou equipe), área e
   departamentos, cada um "só ver" ou "ver e mexer". Nunca libera acesso. Não se apaga; desativado, não entra em novos
   cadastros, e quem já tem continua até ter o acesso desativado.
6. **Liberação por pessoa.** O diretor soma departamentos a um acesso, por empresa, com "só ver" ou "ver e mexer".
   Departamento liberado abre o departamento inteiro. Na própria área, quem é da equipe vê só o que é dele.
7. **Só ver** é travado no banco: a permissão só vale em transação de leitura, em que o Postgres recusa qualquer gravação.
8. Empresa cliente não usa cargo novo nem liberação por departamento.
9. **Registros.** Atividades (a `auditoria` que já existe) e Erros (tabela nova, 90 dias, sem e-mail, telefone nem
   número longo na mensagem). Diretor vê as empresas dele; Implantador, as do grupo e os erros das clientes.

## Caminhos

- **Cada departamento abre os cargos que a proteção já conhece (escolhido).** Reaproveita as regras testadas.
- Uma permissão por tabela e por pessoa: refaz toda a proteção.
- "Só ver" escondendo botões: não protege quem chama o banco direto.

## Conferência

Uma conta por caso em `banco/conferir.mjs`, no banco de teste. Produção só com outro sim do Neto.
