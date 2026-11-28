# Recherches : nouveau site Paris Tennis Padel

Notes d'exploration (novembre 2026). Le script de réservation actuel (`index.js`) ne fonctionne plus : `tennis.paris.fr` n'affiche plus qu'une page « Le site a déménagé ».

## Nouveau site

- Adresse : `https://tennispadel.paris.fr/tennispadel/` (tennis **et** padel)
- Accueil : `jsp/site/Portal.jsp?page=paristennis&sport=1` (`sport=1` = tennis)
- Page d'un centre : `jsp/site/Portal.jsp?page=centre-sportif&id=<idCentre>` (Suzanne Lenglen = 188). Correspondance nom → id : [`centres.json`](centres.json) (39 centres).
- Mes réservations : `jsp/site/Portal.jsp?page=reservations`

## Connexion (Mon Paris)

1. Accueil → menu `#dropdownMenuMonParisUser` → « Connexion »
2. Formulaire sur `v70-auth.paris.fr` : `#username`, `#password`, bouton `button[name=Submit]` (« Continuer »)
3. Retour automatique sur `tennispadel.paris.fr`

Blocages possibles, à faire **une fois à la main** sur chaque compte :
- acceptation des nouvelles CGU Mon Paris (page `moncompte.paris.fr … page=entry`)
- inscription Tennis-Padel avec vérification de la pièce d'identité (`getCheckIdentity`)

## Créneaux

**Page d'un centre** (publique) : pour chaque jour affiché (`h3.tc-center-list-court-date`, ex. « Jeudi 12 novembre »), chaque court (`li[data-js-center-slot-container]`) donne :
- numéro : `h4.tc-center-list-court-number` (« Court n° 13 »)
- type : texte « Court couvert » / « Court découvert », surface dans `.badge-label` (Résine, Bitume, Béton poreux…)
- créneaux libres : `input[name="creneauRadio"]`, `value` = **id du créneau**, `data-js-slot-annulable` ; heure dans `.tc-center-list-court-radio-hour` (« 16:00 »), prix dans `.tc-center-list-court-radio-price` (« 12 € »)

**API d'occupation** (publique, JSON) : `rest/paristennis/creneaux?idEquipement=<idCentre>&date=YYYY-MM-DD` → `{ html, date }`, tableau heures × courts avec `.cell.available` (Libre), `.cell.reserved` (Particulier), `.cell.asso` (club). Pas d'id de créneau.

[`slots.js`](slots.js) parse la page d'un centre (testé sur une page enregistrée : 1 151 créneaux sur 13 jours, aucun incomplet). En direct depuis Node, la page renvoie encore une erreur 500 après une boucle de redirections OAuth silencieuses (`prompt=none`), alors que `curl -L` fonctionne : **à corriger**.

## Réservation

- Bouton « Réserver ce créneau » (`[data-js-center-slot-button]`) → `jsp/site/Portal.jsp?page=reservation-etape-1&id=<idCréneau>`
- Ouvrir cette URL directement, sans passer par le bouton, mène à une page d'erreur.
- **Au clic, un captcha « Vérifions que vous êtes humain » (Orange Business / liveidentity) s'affiche** : choisir des icônes dans un ordre donné. Exploration arrêtée là. Le captcha n'est pas contourné : il doit être résolu par une personne.
- Étapes suivantes (partenaires, paiement) **pas encore observées** : à récupérer depuis un navigateur (Enregistrer sous → HTML).

## Nouvelles règles (FAQ du site)

- Créneaux ouverts **14 jours à l'avance** (heure d'ouverture non précisée ; le 11/11, les créneaux étaient affichés jusqu'au 23/11)
- **Une seule réservation en cours** par réservataire : attendre qu'elle soit jouée avant d'en refaire une
- Maximum **2 h / semaine** comme réservataire et 2 h / semaine comme partenaire
- **1 à 3 partenaires obligatoires**, saisis avec nom, prénom, **date de naissance** (email facultatif) ; favoris possibles sur le compte ; saisie possible jusqu'au début du créneau
- Pièce d'identité contrôlée à l'accueil pour tous les joueurs
- Annulation jusqu'à 24 h avant ; 5 absences = compte bloqué 1 mois
- Paiement : heure recréditée, carnet, ou achat. Tarif réduit avant 11 h en semaine

## Conséquences pour le projet

- Réécrire `index.js` : nouvelle URL, connexion Mon Paris, sélection via la page du centre, partenaires avec date de naissance, paiement.
- Config : ajouter `birthDate` aux joueurs ; revoir `priceType` ; lancer à J+14 au lieu de J+6 (heure à confirmer).
- Captcha : réservation entièrement automatique impossible sans le contourner. Pistes : alerte ntfy avec lien direct vers le créneau, ou captcha résolu par toi depuis le tableau de bord pendant que le script fait le reste.
