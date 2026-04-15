import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { SlidersHorizontal, RefreshCw, Loader2, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Scoring() {
  const [isRecalculating, setIsRecalculating] = useState(false);

  const parametres = trpc.scoring.getParametres.useQuery();
  const updatePoidsMutation = trpc.scoring.updatePoids.useMutation();
  const toggleMutation = trpc.scoring.toggleParametre.useMutation();
  const recalculateMutation = trpc.scoring.recalculate.useMutation();
  const utils = trpc.useUtils();

  const handlePoidsChange = async (id: number, poids: number) => {
    try {
      await updatePoidsMutation.mutateAsync({ id, poids });
      utils.scoring.getParametres.invalidate();
    } catch (err: any) {
      toast.error(err.message || "Erreur");
    }
  };

  const handleToggle = async (id: number, actif: boolean) => {
    try {
      await toggleMutation.mutateAsync({ id, actif });
      utils.scoring.getParametres.invalidate();
    } catch (err: any) {
      toast.error(err.message || "Erreur");
    }
  };

  const handleRecalculate = async () => {
    setIsRecalculating(true);
    try {
      const result = await recalculateMutation.mutateAsync();
      toast.success(`Scores recalculés pour ${result.count} localités`);
      utils.localites.list.invalidate();
      utils.localites.stats.invalidate();
      utils.dashboard.stats.invalidate();
    } catch (err: any) {
      toast.error(err.message || "Erreur lors du recalcul");
    } finally {
      setIsRecalculating(false);
    }
  };

  const totalPoids = (parametres.data ?? [])
    .filter((p: any) => p.actif)
    .reduce((sum: number, p: any) => sum + p.poids, 0);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Scoring</h1>
            <p className="text-muted-foreground mt-1">
              Configurez les critères et pondérations de priorisation
            </p>
          </div>
          <Button onClick={handleRecalculate} disabled={isRecalculating}>
            {isRecalculating ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Recalcul...</>
            ) : (
              <><RefreshCw className="h-4 w-4 mr-2" />Recalculer les scores</>
            )}
          </Button>
        </div>

        {/* Résumé des poids */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">Total des poids actifs</p>
                  <p className="text-xs text-muted-foreground">
                    La somme des poids est normalisée automatiquement
                  </p>
                </div>
              </div>
              <div className={`text-2xl font-bold ${totalPoids === 100 ? "text-ci-green" : "text-ci-orange"}`}>
                {totalPoids}%
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Liste des critères */}
        <div className="space-y-3">
          {(parametres.data ?? []).map((param: any) => (
            <Card key={param.id} className={!param.actif ? "opacity-60" : ""}>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold">{param.label}</h3>
                        <span className="text-xs text-muted-foreground font-mono bg-muted px-2 py-0.5 rounded">
                          {param.critere}
                        </span>
                      </div>
                      {param.description && (
                        <p className="text-sm text-muted-foreground mt-1">{param.description}</p>
                      )}
                    </div>
                    <Switch
                      checked={param.actif}
                      onCheckedChange={(checked) => handleToggle(param.id, checked)}
                    />
                  </div>

                  {param.actif && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Poids</span>
                        <span className="text-sm font-bold">{param.poids}%</span>
                      </div>
                      <Slider
                        value={[param.poids]}
                        onValueCommit={(values) => handlePoidsChange(param.id, values[0])}
                        max={50}
                        min={0}
                        step={1}
                        className="w-full"
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Explication */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Comment fonctionne le scoring ?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              Chaque localité reçoit un score entre 0 et 100 pour chaque critère actif.
              Le score total est la moyenne pondérée de ces scores individuels.
            </p>
            <p>
              <strong>Couverture réseau :</strong> Les zones blanches (aucune couverture) obtiennent le score maximal.
              Les localités avec 4G obtiennent un score faible.
            </p>
            <p>
              <strong>Population :</strong> Score croissant avec la taille de la population (échelle par paliers).
            </p>
            <p>
              <strong>Services sociaux :</strong> Présence d'école (+40), centre de santé (+35), structure administrative (+25).
            </p>
            <p>
              <strong>Énergie :</strong> Disponibilité de l'électricité (80 si oui, 20 sinon).
            </p>
            <p>
              <strong>Accessibilité :</strong> Basé sur la facilité d'accès déclarée.
            </p>
            <p>
              <strong>Zone stratégique :</strong> Bonus pour les zones frontalières et critères stratégiques.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
