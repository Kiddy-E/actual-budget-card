# Actual Budget Card

Carte Lovelace pour l'intégration Home Assistant [`ha-actualbudget`](https://github.com/jlvcm/ha-actualbudget).
Elle détecte automatiquement les catégories de budget d'Actual et les affiche avec une barre de progression,
les totaux du mois (budgétisé / dépensé / solde) et des groupes.

*Lovelace card for the `ha-actualbudget` integration: auto-discovers budget categories and shows progress bars, totals and groups.*

<p align="center">
  <img src="https://raw.githubusercontent.com/Kiddy-E/actual-budget-card/main/images/preview-fill.png" alt="Actual Budget Card : barres qui se remplissent" width="420">
  <img src="https://raw.githubusercontent.com/Kiddy-E/actual-budget-card/main/images/preview-drain.png" alt="Actual Budget Card : barres qui se vident" width="420">
</p>

## Installation (HACS)

1. HACS → ⋮ → **Dépôts personnalisés** → URL de ce dépôt, type **Tableau de bord (Dashboard)**.
2. Installer **Actual Budget Card**, puis recharger la page (Ctrl+F5).

## Utilisation

Ajouter une carte → **Actual Budget Card** → choisir l'**instance** Actual Budget dans l'éditeur visuel (utile si vous en avez plusieurs). Tout le reste se règle dans l'éditeur, y compris le nom, la couleur et l'icône de chaque catégorie.

```yaml
type: custom:actual-budget-card
title: Nos budgets
```

## Options

| Option | Défaut | Description |
|---|---|---|
| `title` | — | Titre de la carte |
| `instance` | toutes | Instance Actual Budget (préfixe des entités, ex. `actualbudget`) |
| `columns` | `2` | Nombre de colonnes (1 à 4) |
| `item_height` | `48` | Hauteur minimale d'une catégorie, en pixels |
| `display` | `[spent, budgeted, left]` | Informations affichées : `spent` (dépensé), `budgeted` (alloué du mois), `available` (alloué + report), `left` (restant), `percent` |
| `show_labels` | `false` | Libellés complets (« Dépensé 12.00 € · Restant … ») |
| `bar_direction` | `fill` | `fill` : la barre se remplit avec les dépenses. `drain` : elle se vide avec ce qu'il reste |
| `bar_color_mode` | `category` | `category` (couleur de la catégorie) ou `status` (vert / orange / rouge) |
| `budget_source` | `available` | Base de la barre : `available` (alloué + report des mois précédents) ou `budgeted` (budget du mois seul) |
| `overspent_color` | `red` | Couleur de la barre en cas de dépassement |
| `show_totals` | `true` | Pastilles Budgétisé / Dépensé / Solde |
| `show_icon` | `true` | Afficher les icônes |
| `decimals` | `2` | Nombre de décimales |
| `decimal_separator` | `.` | Séparateur décimal (`,` pour la virgule) |
| `currency` | unité du capteur | Symbole affiché |
| `sort` | `name` | `name`, `spent`, `balance` ou `none` |
| `hide_empty` | `false` | Masquer les catégories sans budget ni dépense |
| `exclude` | `[]` | Catégories à exclure (nom ou entité), par exemple les revenus |
| `categories` | `{}` | Nom / icône / couleur par catégorie (aussi dans l'éditeur) |
| `groups` | `[]` | Regroupements (YAML uniquement) |

Les icônes et couleurs sont devinées d'après le nom de la catégorie (Courses, Essence, Loyer…) ; chacune peut être changée catégorie par catégorie.

```yaml
type: custom:actual-budget-card
title: Nos budgets
instance: actualbudget
bar_direction: drain
item_height: 56
display: [spent, left]
exclude: [salaires, starting_balances]
categories:
  courses: { name: Supermarché, icon: mdi:cart, color: orange }
  loyer:   { color: "#8d6e63" }
groups:
  - name: Dépenses courantes
    categories: [courses, reception, essence]
  - name: Dépenses mensuelles
    categories: [loyer, internet_telephones, electricite]
```

Couleurs : noms Mushroom (`red`, `purple`, `blue-grey`…) ou n'importe quelle couleur CSS (`#ff8800`).

## Capteurs attendus

Chaque capteur de catégorie doit exposer les attributs `current_budgeted`, `current_amount` et `current_spent`
(état = solde restant), comme le fait l'intégration `ha-actualbudget`.

## Licence

MIT
