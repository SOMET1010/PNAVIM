import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

export default function Localites() {
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState<string>("");
  const [departement, setDepartement] = useState<string>("");
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const regions = trpc.localites.regions.useQuery();
  const departements = trpc.localites.departements.useQuery(
    region ? { region } : undefined
  );
  const stats = trpc.localites.stats.useQuery();

  const localites = trpc.localites.list.useQuery({
    search: search || undefined,
    region: region || undefined,
    departement: departement || undefined,
    limit: pageSize,
    offset: page * pageSize,
  });

  const totalPages = Math.ceil((localites.data?.total ?? 0) / pageSize);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Localités</h1>
            <p className="text-muted-foreground mt-1">
              {localites.data?.total?.toLocaleString("fr-FR") ?? "—"} localités consolidées
            </p>
          </div>
        </div>

        {/* Stats rapides */}
        {stats.data && (
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
            <div className="p-3 rounded-lg bg-muted/50 text-center">
              <div className="text-lg font-bold">{stats.data.total.toLocaleString("fr-FR")}</div>
              <div className="text-xs text-muted-foreground">Total</div>
            </div>
            <div className="p-3 rounded-lg bg-red-50 text-center">
              <div className="text-lg font-bold text-destructive">{stats.data.sansCouverture.toLocaleString("fr-FR")}</div>
              <div className="text-xs text-muted-foreground">Zones blanches</div>
            </div>
            <div className="p-3 rounded-lg bg-green-50 text-center">
              <div className="text-lg font-bold text-ci-green">{stats.data.avecCouverture.toLocaleString("fr-FR")}</div>
              <div className="text-xs text-muted-foreground">Avec couverture</div>
            </div>
            <div className="p-3 rounded-lg bg-blue-50 text-center">
              <div className="text-lg font-bold text-blue-600">{stats.data.avecScore.toLocaleString("fr-FR")}</div>
              <div className="text-xs text-muted-foreground">Avec score</div>
            </div>
          </div>
        )}

        {/* Filtres */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid gap-3 md:grid-cols-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher une localité..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                  className="pl-9"
                />
              </div>
              <Select value={region || "all"} onValueChange={(v) => { setRegion(v === "all" ? "" : v); setDepartement(""); setPage(0); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Toutes les régions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les régions</SelectItem>
                  {(regions.data ?? []).map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={departement || "all"} onValueChange={(v) => { setDepartement(v === "all" ? "" : v); setPage(0); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les départements" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les départements</SelectItem>
                  {(departements.data ?? []).map((d) => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={() => { setSearch(""); setRegion(""); setDepartement(""); setPage(0); }}>
                Réinitialiser
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tableau */}
        <Card>
          <CardContent className="pt-6">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3 font-medium">Localité</th>
                    <th className="text-left py-2 px-3 font-medium">Région</th>
                    <th className="text-left py-2 px-3 font-medium">Département</th>
                    <th className="text-left py-2 px-3 font-medium">S/Préfecture</th>
                    <th className="text-right py-2 px-3 font-medium">Population</th>
                    <th className="text-center py-2 px-3 font-medium">2G</th>
                    <th className="text-center py-2 px-3 font-medium">3G</th>
                    <th className="text-center py-2 px-3 font-medium">4G</th>
                    <th className="text-right py-2 px-3 font-medium">Score</th>
                    <th className="text-right py-2 px-3 font-medium">Rang</th>
                    <th className="text-left py-2 px-3 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {(localites.data?.data ?? []).map((loc: any) => (
                    <tr key={loc.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="py-2 px-3 font-medium max-w-[180px] truncate">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                          {loc.nomLocalite}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-muted-foreground">{loc.region ?? "—"}</td>
                      <td className="py-2 px-3 text-muted-foreground">{loc.departement ?? "—"}</td>
                      <td className="py-2 px-3 text-muted-foreground">{loc.sousPrefecture ?? "—"}</td>
                      <td className="py-2 px-3 text-right">{loc.population?.toLocaleString("fr-FR") ?? "—"}</td>
                      <td className="py-2 px-3 text-center">
                        <span className={`inline-block h-2 w-2 rounded-full ${loc.couverture2g ? "bg-ci-green" : "bg-red-400"}`} />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`inline-block h-2 w-2 rounded-full ${loc.couverture3g ? "bg-ci-green" : "bg-red-400"}`} />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`inline-block h-2 w-2 rounded-full ${loc.couverture4g ? "bg-ci-green" : "bg-red-400"}`} />
                      </td>
                      <td className="py-2 px-3 text-right font-medium">
                        {loc.scoreTotal > 0 ? loc.scoreTotal.toFixed(1) : "—"}
                      </td>
                      <td className="py-2 px-3 text-right text-muted-foreground">
                        {loc.rangPriorite ?? "—"}
                      </td>
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium">
                          {loc.sourceImport ?? "—"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t">
                <p className="text-sm text-muted-foreground">
                  Page {page + 1} sur {totalPages} — {localites.data?.total?.toLocaleString("fr-FR")} résultats
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {(localites.data?.data ?? []).length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <MapPin className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Aucune localité trouvée</p>
                <p className="text-xs mt-1">Importez des données pour commencer</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
