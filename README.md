# Caravana (protótipo)

Organizador de viagem em grupo para parques. Um link para o grupo, cada pessoa escolhe o nome, vota nas atrações e todos acompanham o painel ao vivo.

- Site estático (GitHub Pages), sem etapa de build.
- Dados no Firestore (plano gratuito). Cada viagem é um documento cujo código só conhece quem recebeu o link.
- `firebase-config.js` nulo = modo local, sem sincronizar.
- `firestore.rules` = regras para colar no console do Firebase.
- `data.js` = atrações, alturas mínimas e fechamentos por data.

Projeto independente, sem vínculo com a Disney.
