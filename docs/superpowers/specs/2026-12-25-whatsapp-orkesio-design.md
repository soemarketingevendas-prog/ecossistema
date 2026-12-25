# WhatsApp pelo Orkesio: etapas 1 a 3

Aprovado por Neto em 25/12/2026.

**Objetivo:** a equipe conecta o número por QR Code, recebe, responde e vê a entrega dentro do Ecossistema.

**Fora desta entrega:** marcar como lida no WhatsApp, "digitando", reações, edição, apagar para todos,
reenvio de avisos perdidos, ligações, grupos e campanhas.

## Escolha

Uma Edge Function no Supabase, `whatsapp`, porque as telas já chamam esse nome e o token do Orkesio
não pode ir para o navegador. É a exceção aprovada à regra "sem funções de servidor".
Descartado: rota no site (mudaria o contrato das telas) e chamada direta do navegador (exporia o token).

## Como funciona

| Pedido                                 | Quem pode                                        | O que faz                                    |
| -------------------------------------- | ------------------------------------------------ | -------------------------------------------- |
| `conectar`, `consultar`, `desconectar` | quem passa em `configura(empresa)`               | cria o número, devolve o QR Code, desliga    |
| `enviar`                               | o autor da mensagem, se ainda a enxerga pelo RLS | envia uma mensagem já gravada como `na_fila` |
| `arquivo` | quem enxerga a mensagem pelo RLS | link de uma hora; documento sempre baixa |
| `anexar` | quem atende a conversa aberta | libera uma subida, no caminho que o servidor escolhe |
| `POST /avisos/<canal>`                 | só a Orkesio, pela assinatura HMAC               | grava mensagens, entregas e conexão          |

- `verify_jwt = false`: a Orkesio não tem login. O código confere a pessoa ou a assinatura.
- O QR Code vai para quem administra, a cada 5 segundos, e nunca é gravado.
- Mensagem repetida não duplica: o banco reserva cada envio uma única vez.
- Arquivo recebido é copiado depois da resposta: a Orkesio desiste em 30 segundos e não repete.
- As regras ficam em `src/integracoes/whatsapp`, testadas sem rede; a função só junta as peças.

## Para ligar

1. Banco 3.2 e o complemento da conta técnica no projeto de teste.
2. Segredos da função: `ORKESIO_URL`, `ORKESIO_ADMIN_TOKEN`, `WHATSAPP_CONTA_EMAIL`, `WHATSAPP_CONTA_SENHA`.
3. Publicar informando o projeto de teste. O `project_id` do `config.toml` é o do Lovable: não usar.
