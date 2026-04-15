import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Upload, BarChart3, Signal, SignalZero } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

export default function Home() {
  const stats = trpc.dashboard.stats.useQuery();
  const recentImports = trpc.dashboard.recentImports.useQuery();
  const [, setLocation] = useLocation();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tableau de bord</h1>
          <p className="text-muted-foreground mt-1">
            Programme Zones Blanches 2026 — Vue d'ensemble
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total localités</CardTitle>
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.data?.totalLocalites?.toLocaleString("fr-FR") ?? "—"}
              </div>
              <p className="text-xs text-muted-foreground">localités consolidées</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Zones blanches</CardTitle>
              <SignalZero className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">
                {stats.data?.sansCouverture?.toLocaleString("fr-FR") ?? "—"}
              </div>
              <p className="text-xs text-muted-foreground">sans couverture réseau</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avec couverture</CardTitle>
              <Signal className="h-4 w-4 text-ci-green" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-ci-green">
                {stats.data?.avecCouverture?.toLocaleString("fr-FR") ?? "—"}
              </div>
              <p className="text-xs text-muted-foreground">couvertes (2G/3G/4G)</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Imports</CardTitle>
              <Upload className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.data?.totalImports ?? "—"}</div>
              <p className="text-xs text-muted-foreground">fichiers importés</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation("/upload")}>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="h-12 w-12 rounded-lg bg-ci-orange/10 flex items-center justify-center shrink-0">
                <Upload className="h-6 w-6 text-ci-orange" />
              </div>
              <div>
                <h3 className="font-semibold">Importer des données</h3>
                <p className="text-sm text-muted-foreground">Charger un fichier Excel ou CSV</p>
              </div>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation("/scoring")}>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                <BarChart3 className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <h3 className="font-semibold">Configurer le scoring</h3>
                <p className="text-sm text-muted-foreground">Ajuster les critères et pondérations</p>
              </div>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation("/resultats")}>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="h-12 w-12 rounded-lg bg-ci-green/10 flex items-center justify-center shrink-0">
                <BarChart3 className="h-6 w-6 text-ci-green" />
              </div>
              <div>
                <h3 className="font-semibold">Voir les résultats</h3>
                <p className="text-sm text-muted-foreground">Liste priorisée et exports</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Imports récents</CardTitle>
          </CardHeader>
          <CardContent>
            {recentImports.data && recentImports.data.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3 font-medium">Source</th>
                      <th className="text-left py-2 px-3 font-medium">Fichier</th>
                      <th className="text-right py-2 px-3 font-medium">Valides</th>
                      <th className="text-right py-2 px-3 font-medium">Erreurs</th>
                      <th className="text-right py-2 px-3 font-medium">Doublons</th>
                      <th className="text-left py-2 px-3 font-medium">Statut</th>
                      <th className="text-left py-2 px-3 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentImports.data.slice(0, 10).map((imp: any) => (
                      <tr key={imp.id} className="border-b last:border-0 hover:bg-muted/50">
                        <td className="py-2 px-3">
                          <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-1 text-xs font-medium">
                            {imp.source}
                          </span>
                        </td>
                        <td className="py-2 px-3 max-w-[200px] truncate">{imp.nomFichier}</td>
                        <td className="py-2 px-3 text-right text-ci-green font-medium">{imp.nbLignesValides ?? 0}</td>
                        <td className="py-2 px-3 text-right text-destructive">{imp.nbLignesErreur ?? 0}</td>
                        <td className="py-2 px-3 text-right text-muted-foreground">{imp.nbDoublons ?? 0}</td>
                        <td className="py-2 px-3">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            imp.statut === "valide" ? "bg-green-100 text-green-700" :
                            imp.statut === "erreur" ? "bg-red-100 text-red-700" :
                            imp.statut === "en_cours" ? "bg-yellow-100 text-yellow-700" :
                            "bg-gray-100 text-gray-700"
                          }`}>
                            {imp.statut}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-muted-foreground">
                          {imp.createdAt ? new Date(imp.createdAt).toLocaleDateString("fr-FR") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Upload className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Aucun import pour le moment</p>
                <Button variant="outline" className="mt-3" onClick={() => setLocation("/upload")}>
                  Importer des données
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
