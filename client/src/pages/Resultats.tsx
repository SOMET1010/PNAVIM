import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3, Download, FileSpreadsheet, MapPin, Trophy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Resultats() {
  const [exportType, setExportType] = useState<"brut" | "enrichi" | "score">("score");
  const [exportRegion, setExportRegion] = useState<string>("");

  const regions = trpc.localites.regions.useQuery();
  const stats = trpc.localites.stats.useQuery();

  // Top 50 localités prioritaires
  const topLocalites = trpc.localites.list.useQuery({
    hasScore: true,
    limit: 50,
    offset: 0,
  });

  const exportData = trpc.export.getData.useQuery(
    {
      type: exportType,
      region: exportRegion || undefined,
      limit: 100000,
    },
    { enabled: false }
  );

  const handleExportCSV = async () => {
    try {
      const result = await exportData.refetch();
      const data = result.data;
      if (!data || data.length === 0) {
        toast.error("Aucune donnée à exporter");
        return;
      }

      // Générer le CSV
      const headers = Object.keys(data[0]);
      const csvRows = [
        headers.join(";"),
        ...data.map((row: any) =>
          headers.map((h) => {
            const val = row[h];
            if (val == null) return "";
            if (typeof val === "boolean") return val ? "Oui" : "Non";
            return String(val).replace(/;/g, ",");
          }).join(";")
        ),
      ];
      const csvContent = "\uFEFF" + csvRows.join("\n"); // BOM pour Excel

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `pnavim_export_${exportType}_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);

      toast.success(`${data.length} lignes exportées`);
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'export");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Résultats & Export</h1>
          <p className="text-muted-foreground mt-1">
            Liste priorisée des localités et outils d'export
          </p>
        </div>

        {/* Export */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5" />
              Exporter les données
            </CardTitle>
            <CardDescription>
              Téléchargez les données consolidées au format CSV (compatible Excel)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="text-sm font-medium mb-2 block">Type d'export</label>
                <Select value={exportType} onValueChange={(v: any) => setExportType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="brut">Données brutes</SelectItem>
                    <SelectItem value="enrichi">Données enrichies</SelectItem>
                    <SelectItem value="score">Avec scores</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Région (optionnel)</label>
                <Select value={exportRegion || "all"} onValueChange={(v) => setExportRegion(v === "all" ? "" : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Toutes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les régions</SelectItem>
                    {(regions.data ?? []).map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={handleExportCSV} className="w-full">
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Exporter en CSV
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Top 50 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-ci-orange" />
              Top 50 — Localités prioritaires
            </CardTitle>
            <CardDescription>
              Classement basé sur le score de priorisation calculé
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(topLocalites.data?.data ?? []).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-center py-2 px-3 font-medium w-12">Rang</th>
                      <th className="text-left py-2 px-3 font-medium">Localité</th>
                      <th className="text-left py-2 px-3 font-medium">Région</th>
                      <th className="text-left py-2 px-3 font-medium">Département</th>
                      <th className="text-right py-2 px-3 font-medium">Population</th>
                      <th className="text-center py-2 px-3 font-medium">Couverture</th>
                      <th className="text-right py-2 px-3 font-medium">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(topLocalites.data?.data ?? []).map((loc: any, idx: number) => (
                      <tr key={loc.id} className="border-b last:border-0 hover:bg-muted/50">
                        <td className="py-2 px-3 text-center">
                          <span className={`inline-flex items-center justify-center h-6 w-6 rounded-full text-xs font-bold ${
                            idx < 3 ? "bg-ci-orange text-white" :
                            idx < 10 ? "bg-ci-orange/20 text-ci-orange" :
                            "bg-muted text-muted-foreground"
                          }`}>
                            {loc.rangPriorite ?? idx + 1}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-medium">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                            {loc.nomLocalite}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-muted-foreground">{loc.region ?? "—"}</td>
                        <td className="py-2 px-3 text-muted-foreground">{loc.departement ?? "—"}</td>
                        <td className="py-2 px-3 text-right">{loc.population?.toLocaleString("fr-FR") ?? "—"}</td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <span className={`h-2 w-2 rounded-full ${loc.couverture2g ? "bg-ci-green" : "bg-red-400"}`} title="2G" />
                            <span className={`h-2 w-2 rounded-full ${loc.couverture3g ? "bg-ci-green" : "bg-red-400"}`} title="3G" />
                            <span className={`h-2 w-2 rounded-full ${loc.couverture4g ? "bg-ci-green" : "bg-red-400"}`} title="4G" />
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span className="font-bold text-ci-orange">{loc.scoreTotal?.toFixed(1) ?? "—"}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Aucun score calculé</p>
                <p className="text-xs mt-1">Importez des données puis lancez le calcul des scores</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
