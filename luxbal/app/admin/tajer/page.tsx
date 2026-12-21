"use client";

import { useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/AuthProvider";
import { useResource } from "@/components/admin/hooks";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Card, Empty, ErrorBox, Loading, Notice, PageHeader, Table, Td } from "@/components/admin/ui";
import { errorMessage } from "@/lib/admin/api";
import { dateTime } from "@/lib/admin/format";
import type { SyncLog, TajerInfo } from "@/lib/admin/types";

const LOG_TONE = { success: "green", error: "red", skipped: "amber" } as const;
const LOG_LABEL = { success: "Réussie", error: "Erreur", skipped: "Ignorée" } as const;

export default function TajerPage() {
  return (
    <RequireArea area="tajer">
      <Tajer />
    </RequireArea>
  );
}

function Tajer() {
  const api = useApi();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useResource<TajerInfo>("/api/admin/tajer");
  const [syncing, setSyncing] = useState(false);

  const sync = async () => {
    setSyncing(true);
    try {
      const log = await api.post<SyncLog>("/api/admin/tajer/sync");
      setData((d) => ({ configured: d?.configured ?? false, url: d?.url ?? null, logs: [log, ...(d?.logs ?? [])] }));
      if (log.status === "success") toast.success(log.message || "Synchronisation terminée.");
      else if (log.status === "skipped") toast.info(log.message || "Synchronisation ignorée.");
      else toast.error(log.message || "Erreur de synchronisation.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Connecteur TAJER"
        subtitle="Synchronisation des stocks avec le logiciel de gestion TAJER"
        actions={
          <Button variant="gold" onClick={sync} loading={syncing}>
            Synchroniser
          </Button>
        }
      />
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <Card title="État">
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${data.configured ? "bg-emerald-500" : "bg-amber-500"}`} />
                  {data.configured ? <Badge tone="green">Configuré</Badge> : <Badge tone="amber">Non configuré</Badge>}
                </div>
                {data.url && (
                  <p>
                    Serveur : <span className="font-mono">{data.url}</span>
                  </p>
                )}
                {!data.configured && (
                  <p className="text-xs text-navy/60">
                    Les variables <span className="font-mono">TAJER_API_URL</span> et <span className="font-mono">TAJER_API_KEY</span> doivent être définies côté API.
                  </p>
                )}
                {data.logs[0] && <p className="text-xs text-navy/60">Dernière tentative : {dateTime(data.logs[0].created_at)}</p>}
              </div>
            </Card>
            <Notice>
              <p className="font-semibold">Fonctionnement</p>
              <p className="mt-1">
                La synchronisation récupère les quantités en stock depuis TAJER et met à jour les produits correspondants (par SKU ou par identifiant TAJER
                renseigné sur la fiche produit). Un article à 0 passe en « vendu », un article revenu en stock repasse « disponible ».
              </p>
              <p className="mt-2">
                <strong>Le connecteur sera finalisé dès réception de la documentation de l&apos;API TAJER</strong> et de la clé d&apos;accès : l&apos;interface
                (correspondance SKU ⇄ TAJER, journal de synchronisation) est déjà en place.
              </p>
            </Notice>
          </div>

          <Card title="Journal de synchronisation (50 dernières)" padded={false}>
            {data.logs.length === 0 ? (
              <Empty>Aucune synchronisation pour le moment.</Empty>
            ) : (
              <Table head={["Date", "Statut", "Sens", "Message", "Détails"]}>
                {data.logs.map((l) => (
                  <tr key={l.id}>
                    <Td className="whitespace-nowrap text-xs text-navy/70">{dateTime(l.created_at)}</Td>
                    <Td>
                      <Badge tone={LOG_TONE[l.status] ?? "neutral"}>{LOG_LABEL[l.status] ?? l.status}</Badge>
                    </Td>
                    <Td className="text-xs">{l.direction === "pull" ? "TAJER → site" : l.direction}</Td>
                    <Td>{l.message || "—"}</Td>
                    <Td className="text-xs text-navy/60">
                      {Object.keys(l.stats ?? {}).length
                        ? Object.entries(l.stats)
                            .map(([k, v]) => `${k} : ${String(v)}`)
                            .join(" · ")
                        : "—"}
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
