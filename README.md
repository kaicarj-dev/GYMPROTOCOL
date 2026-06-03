# Checklist diário

Site pessoal simples, zerado por padrão, para montar sua própria rotina de refeições, suplementos, água e peso diário.

Visual em estilo dark gym, com fundo de academia, símbolo vermelho angular, painel de progresso, animações leves, abas editáveis e foco em uso rápido no celular.

## Abas

- Refeições
- Suplementos
- Água
- Acompanhamento

## Como abrir

Abra o arquivo `index.html` no navegador.

Também dá para servir a pasta localmente com qualquer servidor estático. Exemplo:

```bash
python3 -m http.server 4173
```

Depois acesse `http://127.0.0.1:4173`.

## Dados

Tudo fica salvo no `localStorage` do navegador. Não existe login, banco de dados ou backend.

O reset diário desmarca apenas os checkboxes quando muda o dia. Os itens cadastrados e histórico de peso continuam salvos.

O botão `Resetar checklist diário` faz o mesmo reset manualmente: ele limpa apenas os checkboxes do dia e mantém refeições, suplementos, metas de água e pesos salvos.

Se o navegador bloquear `localStorage` ao abrir o arquivo direto por `file://`, o site continua funcionando na sessão atual. Para persistência completa, prefira abrir por um servidor local ou pelo GitHub Pages.

## Organização

As refeições, suplementos e metas de água são ordenados pelo campo de horário quando ele estiver preenchido. O histórico de pesos fica em ordem cronológica pela data.

## GitHub Pages

Este projeto já está pronto para hospedagem estática no GitHub Pages.

1. Crie um repositório no GitHub.
2. Envie estes arquivos para a branch `main`.
3. No GitHub, abra `Settings` > `Pages`.
4. Em `Build and deployment`, escolha `Deploy from a branch`.
5. Selecione a branch `main` e a pasta `/root`.
6. Salve e aguarde o link público ser gerado.
