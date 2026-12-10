# PROMOKIT AI

Studio marketing responsive : création de publicités, publications sociales, descriptions de produits et scripts vidéo, avec historique et offres Free, Pro et Business.

## Démarrage local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000). Sans identifiants, l'application s'ouvre en mode aperçu : les contenus sont enregistrés dans le navigateur et le générateur fournit des exemples déterministes.

## Configuration des services

1. Renseignez `OPENAI_API_KEY` dans `.env.local` pour activer les générations IA. `OPENAI_MODEL` est facultatif (`gpt-4o-mini` par défaut). La clé reste côté serveur.
2. Créez un projet Supabase et renseignez son URL et sa clé publique dans `.env.local`. Exécutez `supabase/migrations/20261210000000_create_generated_contents.sql` dans le SQL Editor Supabase. L'authentification par e-mail/mot de passe, l'historique cloud et la limite mensuelle Free côté serveur seront alors activés.
3. Configurez à la fois Supabase et OpenAI pour activer la génération IA authentifiée ; sans cette configuration, le générateur utilise des exemples de démonstration déterministes.
4. Lancez `npm run build` avant le déploiement. L'application Next.js peut être déployée sur Vercel.

Sans Supabase, l'accès local est uniquement un mode de démonstration : il ne constitue pas un système d'authentification sécurisé. L'historique local ne se synchronise pas entre appareils.

## Fonctionnalités et limites du MVP

- Interface responsive en français, utilisable sur téléphone et ordinateur.
- Générateurs de publicités, publications, descriptions produit et scripts vidéo, avec langue, canal et ton configurables.
- Historique filtrable, copie dans le presse-papiers, suppression d'un contenu ou de tout l'historique.
- Quotas mensuels affichés : Free (10), Pro (200) et Business (1 000). La réservation sécurisée côté serveur est limitée au quota Free tant que le paiement et la gestion des abonnements ne sont pas connectés.
- Les offres et tarifs (4 900 et 9 900 XOF/mois) sont affichés, mais la facturation n'est pas encore connectée : leur sélection est une simulation locale, sans débit.

## Commandes

```bash
npm run dev
npm run lint
npm run build
```
