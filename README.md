# Amigo Secreto IBAN

Adaptação para a IBAN de [dmodena/secretsanta](https://github.com/dmodena/secretsanta), originalmente baseado em [arcanis/secretsanta](https://github.com/arcanis/secretsanta). Licença MIT do projeto original preservada em LICENSE.

## Publicação
Hospedagem na Vercel. Requer as funções Node e um Vercel Blob privado conectado ao projeto. A versão estática do GitHub Pages não realiza os novos sorteios. Instale dependências com `npm install` e rode `npm test`.

## Uso
Adicione participantes distintos (2–200), restrições opcionais e dados do evento. O servidor sorteia os pares e retorna somente nomes dos destinatários e tokens aleatórios individuais. Os dados ficam em armazenamento privado, com cada token indexado por SHA-256. Abrir o link consulta apenas metadados; confirmar o botão de revelar consome o token por escrita condicional com ETag, removendo os nomes do registro antes de devolver o resultado. O marcador de consumo não contém nomes. Os links são credenciais de posse: quem tiver um link não usado pode consumi-lo. Não há recuperação se a página for fechada ou a resposta se perder após o consumo. Novo sorteio não cancela links anteriores. Links da versão antiga não podem ser protegidos retroativamente; gere novos links. A logo IBAN não é licenciada pela licença MIT do projeto original.

## Arquivos
index.html, styles.css, app.js e iban-logo.png compõem o site. api/ e lib/ implementam o backend, tests/ verifica a lógica e pairing.html mantém compatibilidade com links antigos.