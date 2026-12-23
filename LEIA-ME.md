# Poeira Tecnologia

Sua plataforma de sistemas para barbearia, pet shop e estética, já com a sua marca.

## Jeito mais fácil: o instalador

- **Windows:** dois cliques em `instalar.cmd`
- **Mac e Linux:** `bash instalar.sh`

Ele confere a máquina, instala o que faltar e abre no navegador. Você escolhe: ver no computador ou
colocar no ar na sua VPS. Nenhuma chave é obrigatória: pagamento, e-mail e IA você liga depois, dentro
do sistema, em **Conexões**. Prefere só o terminal? `node assistente.mjs --terminal`
O passo a passo completo, com os erros mais comuns, está em **GUIA-DE-INSTALACAO.html** (abra no navegador).

## Com Docker

    docker compose up -d                                   # no computador: http://localhost:3000
    DOMINIO=poeira.tech docker compose --profile https up -d   # numa VPS, já com HTTPS

A senha do admin aparece uma vez em `docker compose logs sistema`.

## Testar no seu computador

Precisa só do Node 22 ou mais novo. O banco vem junto.

    node testar.mjs

## Subir na VPS (Ubuntu 24.04, 4 GB de RAM)

1. No seu domínio, crie dois registros A para o IP da VPS: `@` e `*`.
2. Nesta pasta, rode:

       node subir.mjs IP-DA-VPS

Ele envia tudo, instala Node, Postgres e HTTPS, cria o banco e o seu admin.
Se preferir fazer dentro da VPS: `sudo bash instalar-vps.sh poeira.tech`.

Veio pelo GitHub? Coloque o `configuracao.env` que você baixou nesta pasta antes de rodar.

## Os três sistemas, juntos ou separados

Barbearia, pet shop e estética vêm neste mesmo projeto: uma instalação, um banco e um admin para os três.
Cada negócio que se cadastra escolhe o segmento e recebe o painel dele.

Quer vender só um? No admin, em **Configurações > Geral > Segmentos que você vende**, desmarque os outros e salve.
Eles somem do site e do cadastro na hora. Para voltar, é só marcar. Quem já é cliente continua usando.

## Versões novas e bônus

No seu admin, abra **Atualizações**: mostra o que saiu, baixa a versão nova e libera o bônus no Pix.
Só você vê essa tela. Ela consulta a loja quando você abre, e mais nunca.

## Deixou alguma coisa para depois?

- Chaves: no seu admin, em **Conexões** (ou `node configurar.mjs`)
- Domínio: o `subir.mjs` pergunta, ou rode `node definir-dominio.mjs seudominio.com.br`
- Senha do admin: se não criou, o instalador cria e mostra no fim

## Receber pagamento dos seus clientes

No Mercado Pago, cadastre o webhook `https://poeira.tech/api/webhooks/mercadopago`.

## O que vem

- One page e uma página de venda para cada segmento
- Cadastro com teste grátis
- Painel completo da unidade: agenda, clientes, equipe, financeiro, produtos, planos e site
- Seu admin: clientes, planos, cobrança, chamados, equipe e configurações
- Bônus escolhidos: Afiliados, Artigos, Campanhas, Serviços, Loja digital, Aulas, IA e FAQ

## Chaves que são suas

| Para | No `.env` |
|---|---|
| Cobrar seus clientes | `MP_ACCESS_TOKEN`, `NEXT_PUBLIC_MP_PUBLIC_KEY`, `MP_WEBHOOK_SECRET` |
| Enviar e-mail | `RESEND_API_KEY` |
| IA no painel (opcional) | `ANTHROPIC_API_KEY` |
| Proteger o login de robôs | `NEXT_PUBLIC_HCAPTCHA_SITE_KEY`, `HCAPTCHA_SECRET_KEY` |

Os termos de uso e a política de privacidade são modelos: revise antes de vender.
