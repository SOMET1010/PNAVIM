export const COOKIE_NAME = "app_session_id";
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;
export const AXIOS_TIMEOUT_MS = 30_000;
export const UNAUTHED_ERR_MSG = "Veuillez vous connecter (10001)";
export const NOT_ADMIN_ERR_MSG = "Vous n'avez pas les permissions requises (10002)";

export const SOURCES = ["ANSTAT", "ARTCI", "PNCR", "PADCI", "MTNIT", "AIGF", "AUTRE"] as const;
export type Source = (typeof SOURCES)[number];

export const APP_NAME = "PNAVIM";
export const APP_DESCRIPTION = "Outil de Consolidation et de Priorisation des Localités — Programme Zones Blanches 2026";
