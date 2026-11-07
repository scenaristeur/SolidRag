// Setup file for tests
import i18n from '../i18n'

globalThis.__VUE_PROD_DEVTOOLS__ = false

// Les tests unitaires sont écrits en français : on fige la locale par défaut
// pour que les messages d'erreur des services restent stables.
i18n.global.locale = 'fr'
