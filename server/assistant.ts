/**
 * MODULE ASSISTANT IA
 * Explication et suggestion uniquement — ne modifie pas les données
 * L'IA n'invente pas, le scoring reste déterministe
 */

import { invokeLLM } from "./_core/llm";
import type { Localite, ParametreScoring } from "../drizzle/schema";
import { calculerScore, expliquerScore, type ScoringResult } from "./scoring";

const SYSTEM_PROMPT = `Tu es un assistant IA spécialisé dans le Programme National de Couverture des Zones Blanches en Côte d'Ivoire (PNSDEA / Programme Zones Blanches 2026).

Ton rôle est d'aider les décideurs à :
- Comprendre les scores de priorisation des localités
- Expliquer pourquoi une localité est prioritaire ou non
- Suggérer des ajustements de pondération
- Détecter des anomalies dans les données
- Produire des synthèses décisionnelles

RÈGLES STRICTES :
1. Tu ne modifies JAMAIS les données directement
2. Tu ne fabriques JAMAIS de données — tu analyses uniquement ce qui existe
3. Le scoring est déterministe — tu expliques les résultats, tu ne les changes pas
4. Tes suggestions sont des recommandations, pas des actions automatiques
5. Tu réponds toujours en français
6. Tu es factuel et précis, avec des chiffres quand c'est possible

Format de réponse : Markdown structuré avec titres, listes et tableaux quand pertinent.`;

export interface AssistantMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/**
 * Génère un contexte de données pour l'assistant
 */
function buildDataContext(
  localites: Localite[],
  parametres: ParametreScoring[],
  stats?: { total: number; avecCouverture: number; sansCouverture: number; avecScore: number }
): string {
  let context = "## Contexte des données actuelles\n\n";

  if (stats) {
    context += `- Total localités : ${stats.total}\n`;
    context += `- Avec couverture réseau : ${stats.avecCouverture}\n`;
    context += `- Sans couverture (zones blanches) : ${stats.sansCouverture}\n`;
    context += `- Avec score calculé : ${stats.avecScore}\n\n`;
  }

  if (parametres.length > 0) {
    context += "### Paramètres de scoring actifs :\n";
    context += "| Critère | Poids | Actif |\n|---------|-------|-------|\n";
    for (const p of parametres) {
      context += `| ${p.label} | ${p.poids}% | ${p.actif ? "Oui" : "Non"} |\n`;
    }
    context += "\n";
  }

  if (localites.length > 0) {
    const top10 = localites
      .filter((l) => (l.scoreTotal ?? 0) > 0)
      .sort((a, b) => (b.scoreTotal ?? 0) - (a.scoreTotal ?? 0))
      .slice(0, 10);

    if (top10.length > 0) {
      context += "### Top 10 localités prioritaires :\n";
      context += "| Rang | Localité | Région | Score | Population |\n|------|----------|--------|-------|------------|\n";
      for (const loc of top10) {
        context += `| ${loc.rangPriorite ?? "-"} | ${loc.nomLocalite} | ${loc.region ?? "-"} | ${loc.scoreTotal?.toFixed(1) ?? "0"} | ${loc.population ?? "-"} |\n`;
      }
      context += "\n";
    }
  }

  return context;
}

/**
 * Envoie un message à l'assistant IA et retourne la réponse
 */
export async function chatWithAssistant(
  userMessage: string,
  history: AssistantMessage[],
  localites: Localite[],
  parametres: ParametreScoring[],
  stats?: { total: number; avecCouverture: number; sansCouverture: number; avecScore: number }
): Promise<string> {
  const dataContext = buildDataContext(localites, parametres, stats);

  const messages = [
    { role: "system" as const, content: SYSTEM_PROMPT },
    { role: "system" as const, content: dataContext },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user" as const, content: userMessage },
  ];

  try {
    const result = await invokeLLM({ messages });
    const content = result.choices?.[0]?.message?.content;
    if (!content) return "Je n'ai pas pu générer de réponse. Veuillez reformuler votre question.";
    return typeof content === "string" ? content : JSON.stringify(content);
  } catch (error) {
    console.error("[Assistant IA] Erreur:", error);
    return "Une erreur est survenue lors de la communication avec l'assistant IA. Veuillez réessayer.";
  }
}

/**
 * Explique le score d'une localité spécifique via l'IA
 */
export async function explainLocaliteScore(
  localite: Localite,
  parametres: ParametreScoring[]
): Promise<string> {
  const result = calculerScore(localite, parametres);
  const baseExplication = expliquerScore(localite, parametres, result);

  const messages = [
    { role: "system" as const, content: SYSTEM_PROMPT },
    {
      role: "user" as const,
      content: `Voici l'analyse technique du score de la localité "${localite.nomLocalite}". Reformule cette analyse de manière claire et accessible pour un décideur, en ajoutant des recommandations :\n\n${baseExplication}`,
    },
  ];

  try {
    const llmResult = await invokeLLM({ messages });
    const c = llmResult.choices?.[0]?.message?.content;
    return typeof c === "string" ? c : baseExplication;
  } catch {
    return baseExplication;
  }
}
