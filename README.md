# 🎁 Mimo Secreto

Site fofinho para organizar amigo oculto: o organizador cria o evento, convida a turma por email ou WhatsApp, cada pessoa preenche nome, endereço e lista de desejos, e o sorteio respeita as exclusões (se Ana não pode tirar Marcos, Marcos também não tira Ana).

Tudo grátis:

| Parte | Onde | Plano |
| --- | --- | --- |
| Código | GitHub (este repositório) | grátis |
| Site | GitHub Pages | grátis |
| Banco de dados | Supabase (esquema `amigo_oculto`) | grátis |
| Convites | link pessoal enviado pelo seu email ou WhatsApp | grátis |

## Como funciona

- **Sem cadastro nem senha.** Cada evento tem um link secreto do organizador (`#/admin/...`) e cada participante tem um link pessoal (`#/p/...`).
- **Convite por email:** o botão "✉️ Email" abre o seu aplicativo de email com a mensagem e o link pessoal já escritos.
- **Sorteio:** acontece sozinho na data do sorteio (quando alguém abre o site nesse dia) ou na hora, pelo botão "Sortear agora". Cada pessoa só vê quem ela tirou, nem o organizador sabe os pares.
- **Segurança:** as tabelas ficam num esquema que a API não expõe; o site só consegue chamar as funções `amigo_*`, que conferem o token antes de qualquer coisa.

## Arquivos

- `index.html`, `style.css`, `app.js`: o site (HTML/CSS/JS puro, sem build).
- `config.js`: endereço e chave pública do Supabase.
- `supabase/migrations/`: o SQL do banco.

## Rodar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```
