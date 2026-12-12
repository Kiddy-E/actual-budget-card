# Actual Budget Card

Carte Lovelace pour l'intégration Home Assistant [`ha-actualbudget`](https://github.com/jlvcm/ha-actualbudget).
Elle détecte automatiquement les catégories de budget d'Actual et les affiche avec une barre de progression,
les totaux du mois (budgétisé / dépensé / solde) et des groupes.

*Lovelace card for the `ha-actualbudget` integration: auto-discovers budget categories and shows progress bars, totals and groups.*

## Installation (HACS)

1. HACS → ⋮ → **Dépôts personnalisés** → URL de ce dépôt, type **Tableau de bord (Dashboard)**.
2. Installer **Actual Budget Card**, puis recharger la page (Ctrl+F5).

## Utilisation

Ajouter une carte → **Actual Budget Card** → choisir l'appareil Actual Budget dans l'éditeur visuel. C'est tout.

```yaml
type: custom:actual-budget-card
title: Nos budgets
```

## Options

| Option | Défaut | Description |
|---|---|---|
| `title` | — | Titre de la carte |
| `device_id` | tous | Appareil Actual Budget (sélecteur dans l'éditeur) |
| `columns` | `2` | Nombre de colonnes (1 à 4) |
| `show_totals` | `true` | Pastilles Budgétisé / Dépensé / Solde |
| `decimals` | `2` | Nombre de décimales |
| `decimal_separator` | `.` | Séparateur décimal (`,` pour la virgule) |
| `currency` | unité du capteur | Symbole affiché |
| `bar_color_mode` | `category` | `category` (couleur de la catégorie) ou `status` (vert / orange / rouge) |
| `budget_source` | `amount` | `amount` (budget + report) ou `budgeted` (budget du mois seul) |
| `overspent_color` | `red` | Couleur de la barre en cas de dépassement |
| `sort` | `name` | `name`, `spent`, `balance` ou `none` |
| `hide_empty` | `false` | Masquer les catégories sans budget ni dépense |
| `exclude` | `[]` | Catégories à exclure (nom ou entité) |
| `categories` | `{}` | Nom / icône / couleur par catégorie |
| `groups` | `[]` | Regroupements |

Les icônes et couleurs sont devinées d'après le nom de la catégorie (Courses, Essence, Loyer…) et se modifient avec `categories`.

```yaml
type: custom:actual-budget-card
title: Nos budgets
decimal_separator: ","
exclude: [salaires, soldes_de_depart]
categories:
  courses: { icon: mdi:cart, color: purple }
  loyer:   { name: Loyer, icon: mdi:home, color: brown }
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
