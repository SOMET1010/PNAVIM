import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload as UploadIcon, FileSpreadsheet, CheckCircle2, AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { useState, useCallback } from "react";
import { toast } from "sonner";

const SOURCES = ["ANSTAT", "ARTCI", "PNCR", "PADCI", "MTNIT", "AIGF", "AUTRE"] as const;

interface MappingItem {
  source: string;
  target: string | null;
}

export default function UploadPage() {
  const [step, setStep] = useState<"upload" | "mapping" | "result">("upload");
  const [source, setSource] = useState<string>("AUTRE");
  const [file, setFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string>("");
  const [columns, setColumns] = useState<string[]>([]);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>("");
  const [mapping, setMapping] = useState<MappingItem[]>([]);
  const [preview, setPreview] = useState<any[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);

  const systemFields = trpc.upload.systemFields.useQuery();
  const analyzeMutation = trpc.upload.analyzeFile.useMutation();
  const importMutation = trpc.upload.importData.useMutation();
  const utils = trpc.useUtils();

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const maxSize = 50 * 1024 * 1024; // 50MB
    if (selectedFile.size > maxSize) {
      toast.error("Le fichier est trop volumineux (max 50 Mo)");
      return;
    }

    setFile(selectedFile);

    // Lire le fichier en base64
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      setFileContent(base64);
    };
    reader.readAsDataURL(selectedFile);
  }, []);

  const handleAnalyze = useCallback(async () => {
    if (!fileContent || !file) return;
    setIsAnalyzing(true);

    try {
      const result = await analyzeMutation.mutateAsync({
        fileContent,
        fileName: file.name,
        source: source as any,
        sheetName: selectedSheet || undefined,
      });

      if (!result.success) {
        toast.error(result.error || "Erreur lors de l'analyse");
        return;
      }

      setColumns(result.columns ?? []);
      setSheetNames(result.sheetNames ?? []);
      setMapping((result.suggestedMapping as MappingItem[]) ?? []);
      setPreview(result.preview ?? []);
      setTotalRows(result.totalRows ?? 0);
      setStep("mapping");
      toast.success(`${result.totalRows} lignes détectées`);
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'analyse");
    } finally {
      setIsAnalyzing(false);
    }
  }, [fileContent, file, source, selectedSheet, analyzeMutation]);

  const handleImport = useCallback(async () => {
    if (!fileContent || !file) return;
    setIsImporting(true);

    try {
      const result = await importMutation.mutateAsync({
        fileContent,
        fileName: file.name,
        source: source as any,
        sheetName: selectedSheet || undefined,
        mapping: mapping.map((m) => ({
          source: m.source,
          target: m.target,
        })),
      });

      if (!result.success) {
        toast.error(result.error || "Erreur lors de l'import");
        return;
      }

      setImportResult(result);
      setStep("result");
      utils.dashboard.stats.invalidate();
      utils.dashboard.recentImports.invalidate();
      toast.success("Import terminé avec succès !");
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'import");
    } finally {
      setIsImporting(false);
    }
  }, [fileContent, file, source, selectedSheet, mapping, importMutation, utils]);

  const updateMapping = (sourceCol: string, targetField: string | null) => {
    setMapping((prev) =>
      prev.map((m) => (m.source === sourceCol ? { ...m, target: targetField === "none" ? null : targetField } : m))
    );
  };

  const resetForm = () => {
    setStep("upload");
    setFile(null);
    setFileContent("");
    setColumns([]);
    setMapping([]);
    setPreview([]);
    setImportResult(null);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import de données</h1>
          <p className="text-muted-foreground mt-1">
            Chargez un fichier Excel ou CSV et mappez les colonnes vers le schéma consolidé
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 text-sm">
          {["Fichier", "Mapping", "Résultat"].map((label, idx) => {
            const stepIdx = ["upload", "mapping", "result"].indexOf(step);
            const isActive = idx === stepIdx;
            const isDone = idx < stepIdx;
            return (
              <div key={label} className="flex items-center gap-2">
                {idx > 0 && <ArrowRight className="h-3 w-3 text-muted-foreground" />}
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                    isActive ? "bg-primary text-primary-foreground" :
                    isDone ? "bg-ci-green/10 text-ci-green" :
                    "bg-muted text-muted-foreground"
                  }`}
                >
                  {isDone && <CheckCircle2 className="h-3 w-3" />}
                  {label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Step 1: Upload */}
        {step === "upload" && (
          <Card>
            <CardHeader>
              <CardTitle>Sélectionner un fichier</CardTitle>
              <CardDescription>
                Formats acceptés : .xlsx, .xls, .csv — Taille max : 50 Mo
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium mb-2 block">Source des données</label>
                  <Select value={source} onValueChange={setSource}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SOURCES.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Fichier</label>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileSelect}
                    className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 file:cursor-pointer"
                  />
                </div>
              </div>

              {file && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <FileSpreadsheet className="h-5 w-5 text-ci-green" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / 1024).toFixed(0)} Ko — Source : {source}
                    </p>
                  </div>
                  <Button onClick={handleAnalyze} disabled={isAnalyzing || !fileContent}>
                    {isAnalyzing ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Analyse...</>
                    ) : (
                      <>Analyser</>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 2: Mapping */}
        {step === "mapping" && (
          <>
            {sheetNames.length > 1 && (
              <Card>
                <CardContent className="pt-6">
                  <label className="text-sm font-medium mb-2 block">Feuille Excel</label>
                  <Select value={selectedSheet || sheetNames[0]} onValueChange={(v) => {
                    setSelectedSheet(v);
                    handleAnalyze();
                  }}>
                    <SelectTrigger className="w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sheetNames.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Mapping des colonnes</CardTitle>
                <CardDescription>
                  {totalRows} lignes détectées — Associez chaque colonne source à un champ du schéma consolidé
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-3 font-medium">Colonne source</th>
                        <th className="text-left py-2 px-3 font-medium">Champ cible</th>
                        <th className="text-left py-2 px-3 font-medium">Aperçu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mapping.map((m) => (
                        <tr key={m.source} className="border-b last:border-0">
                          <td className="py-2 px-3 font-mono text-xs">{m.source}</td>
                          <td className="py-2 px-3">
                            <Select
                              value={m.target ?? "none"}
                              onValueChange={(v) => updateMapping(m.source, v)}
                            >
                              <SelectTrigger className="w-56 h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">— Ignorer —</SelectItem>
                                {(systemFields.data ?? []).map((f: any) => (
                                  <SelectItem key={f.key} value={f.key}>
                                    {f.label} {f.required ? "*" : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="py-2 px-3 text-xs text-muted-foreground max-w-[200px] truncate">
                            {preview[0]?.[m.source] != null ? String(preview[0][m.source]) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <Button variant="outline" onClick={() => setStep("upload")}>
                    Retour
                  </Button>
                  <Button onClick={handleImport} disabled={isImporting}>
                    {isImporting ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Import en cours...</>
                    ) : (
                      <>Lancer l'import</>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Preview */}
            {preview.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Aperçu des données (10 premières lignes)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto max-h-64">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b">
                          {columns.slice(0, 8).map((col) => (
                            <th key={col} className="text-left py-1 px-2 font-medium whitespace-nowrap">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {preview.map((row, idx) => (
                          <tr key={idx} className="border-b last:border-0">
                            {columns.slice(0, 8).map((col) => (
                              <td key={col} className="py-1 px-2 max-w-[150px] truncate">
                                {row[col] != null ? String(row[col]) : "—"}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* Step 3: Result */}
        {step === "result" && importResult && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-ci-green" />
                <div>
                  <CardTitle>Import terminé</CardTitle>
                  <CardDescription>Les données ont été consolidées avec succès</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-4">
                <div className="text-center p-4 rounded-lg bg-muted/50">
                  <div className="text-2xl font-bold">{importResult.stats?.totalLignes ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Lignes totales</div>
                </div>
                <div className="text-center p-4 rounded-lg bg-green-50">
                  <div className="text-2xl font-bold text-ci-green">{importResult.stats?.lignesValides ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Lignes valides</div>
                </div>
                <div className="text-center p-4 rounded-lg bg-red-50">
                  <div className="text-2xl font-bold text-destructive">{importResult.stats?.lignesErreur ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Erreurs</div>
                </div>
                <div className="text-center p-4 rounded-lg bg-yellow-50">
                  <div className="text-2xl font-bold text-yellow-600">{importResult.stats?.doublons ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Doublons</div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button onClick={resetForm}>Importer un autre fichier</Button>
                <Button variant="outline" onClick={() => window.location.href = "/localites"}>
                  Voir les localités
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
