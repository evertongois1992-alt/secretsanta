# Amigo Secreto IBAN

Adaptação para a IBAN de [dmodena/secretsanta](https://github.com/dmodena/secretsanta), originalmente baseado em [arcanis/secretsanta](https://github.com/arcanis/secretsanta). Licença MIT do projeto original preservada em LICENSE.

## Publicação
GitHub Pages: Settings → Pages → Deploy from a branch → gh-pages → / (root) → Save. Não requer instalação, build, API ou banco de dados.

## Uso
Adicione participantes distintos (2–200), restrições opcionais de ambos os sentidos, informações do evento e gere os links. Compartilhe cada link por WhatsApp ou copie individualmente. Salve a lista se precisar distribuir mais tarde.

Os dados são processados no navegador. Os novos links carregam apenas os dados daquele par, em fragmento de URL, protegidos por AES-GCM; a chave segue no próprio link, portanto qualquer pessoa que o possua pode abrir o resultado. Não compartilhe o arquivo de links no grupo. Novo sorteio não revoga links antigos. Não há autenticação, armazenamento remoto ou recuperação automática. Requer navegador moderno e HTTPS para geração. A logo IBAN é um recurso de marca da igreja, não uma concessão de licença MIT sobre a marca.

## Arquivos
index.html, styles.css, app.js e iban-logo.png compõem o site. pairing.html mantém compatibilidade com links antigos.