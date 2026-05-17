"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { TextField } from "@/components/form/TextField";
import { Button } from "@/components/ui/Button";
import { mergeVeterinarianProfilesForDisplay } from "@/lib/supabase/veterinarian-profile";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { formatDateTr } from "@/lib/format-tr";
import { AnimaBuddyIdReadonly } from "@/components/ui/AnimaBuddyIdReadonly";
import { LinkedOwnerDetailModal, LinkedPetDetailModal } from "@/components/veterinarian-panel/LinkedConnectionModals";
import { RemoveLinkedOwnerDialog } from "@/components/veterinarian-panel/RemoveLinkedOwnerDialog";
import { IncomingOwnerConnectionRequestCard } from "@/components/veterinarian-panel/IncomingOwnerConnectionRequestCard";
import type { LinkedOwnerListCard, LinkedOwnerPetSnapshot, LinkedOwnerSnapshot } from "@/types/vet-connections";
import { cn } from "@/lib/cn";
import { getRegisteredLinkedPetIdSet } from "@/lib/supabase/vet-patients";

function formatWhen(iso: string) {
  try {
    return formatDateTr(iso.slice(0, 10));
  } catch {
    return iso;
  }
}

function SubsectionBlock({
  title,
  id,
  children,
  className,
}: {
  title: string;
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)}>
      <h3 className="font-meta text-sm font-bold text-slate-900" id={id}>
        {title}
      </h3>
      {children}
    </div>
  );
}

function InboxEmpty({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200/90 bg-slate-50/80 px-4 py-6 text-center">
      <p className="font-sans text-sm text-slate-500">{message}</p>
    </div>
  );
}

export function VeterinarianConnectionsView() {
  const router = useRouter();
  const vetPersonal = useVeterinarianPanelStore((s) => s.personalProfile);
  const vetClinicBranding = useVeterinarianPanelStore((s) => s.clinicProfile);
  const profile = useMemo(
    () => mergeVeterinarianProfilesForDisplay(vetPersonal, vetClinicBranding),
    [vetPersonal, vetClinicBranding],
  );
  const incoming = useVeterinarianPanelStore((s) => s.ownerToVetConnectionRequests);
  const linkedCards = useVeterinarianPanelStore((s) => s.linkedOwnerCards);
  const outgoing = useVeterinarianPanelStore((s) => s.outgoingVetProposedLinks);
  const accept = useVeterinarianPanelStore((s) => s.acceptOwnerToVetRequest);
  const reject = useVeterinarianPanelStore((s) => s.rejectOwnerToVetRequest);
  const propose = useVeterinarianPanelStore((s) => s.proposeLinkToOwnerByAnimaBuddyId);
  const loadLinkedOwnerDetail = useVeterinarianPanelStore((s) => s.loadLinkedOwnerDetail);
  const registerLinkedPatient = useVeterinarianPanelStore((s) => s.registerLinkedOwnerPetAsPatient);
  const removeLinkedOwnerConnection = useVeterinarianPanelStore((s) => s.removeLinkedOwnerConnection);
  const patients = useVeterinarianPanelStore((s) => s.patients);
  const registeredLinkedPetIds = useMemo(() => getRegisteredLinkedPetIdSet(patients), [patients]);
  const [idInput, setIdInput] = useState("");

  const [proposeMsg, setProposeMsg] = useState<null | { ok: boolean; text: string }>(null);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [activeOwner, setActiveOwner] = useState<LinkedOwnerSnapshot | null>(null);
  const [petModalOpen, setPetModalOpen] = useState(false);
  const [activePet, setActivePet] = useState<LinkedOwnerPetSnapshot | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [inboxErr, setInboxErr] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [hydrateErr, setHydrateErr] = useState<string | null>(null);
  const [hydrating, setHydrating] = useState(true);
  const [registerPetBusyId, setRegisterPetBusyId] = useState<string | null>(null);
  const [registerPetErr, setRegisterPetErr] = useState<string | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<null | { ownerUserId: string; displayLabel: string }>(null);

  const pendingOutgoing = outgoing.filter((o) => o.status === "pending");

  const openUnlinkDialog = useCallback((ownerUserId: string, displayLabel: string) => {
    setUnlinkTarget({ ownerUserId, displayLabel });
  }, []);

  const openUnlinkFromListCard = useCallback((o: LinkedOwnerListCard) => {
    const label = o.displayLabel.trim() || o.ownerAnimaBuddyId;
    openUnlinkDialog(o.ownerUserId, label);
  }, [openUnlinkDialog]);

  const refresh = useCallback(async () => {
    setHydrating(true);
    setHydrateErr(null);
    const st = useVeterinarianPanelStore.getState();
    const errConn = await st.loadVetConnectionsFromSupabase();
    const errPatients = await st.loadPatientsFromSupabase();
    setHydrating(false);
    if (errConn) setHydrateErr(errConn);
    else if (errPatients) setHydrateErr(errPatients);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const registerPetAsPatient = useCallback(
    async (ownerUserId: string, petId: string, opts?: { navigateToPatient?: boolean }) => {
      setRegisterPetErr(null);
      setRegisterPetBusyId(petId);
      const err = await registerLinkedPatient(ownerUserId, petId);
      setRegisterPetBusyId(null);
      if (err) {
        setRegisterPetErr(err);
        return;
      }
      if (opts?.navigateToPatient) {
        router.push(`/panel/veteriner/hastalar/${petId}`);
      }
    },
    [registerLinkedPatient, router],
  );

  const handlePropose = async () => {
    setProposeMsg(null);
    setActionErr(null);
    const res = await propose(idInput);
    if (res.ok) {
      setProposeMsg({ ok: true, text: "İstek hayvan sahibi hesabına iletildi. Onaylarında bağlantı tamamlanır." });
      setIdInput("");
      return;
    }
    const messages: Record<string, string> = {
      empty: "AnimaBuddy ID girin.",
      not_found: "Bu AnimaBuddy ID ile kayıtlı hayvan sahibi bulunamadı.",
      owner_free_plan:
        "Bu hayvan sahibi paketi bağlantı için uygun değil (Premium gerekir).",
      already_linked: "Bu sahiple zaten bağlısınız.",
      pending: "Bu sahip için sizin teklifiniz zaten beklemede (giden kutu).",
      has_pending_to_vet:
        "Sahip, bu kliniğe zaten bağlantı isteği göndermiş; önce gelen kutudan yanıtlayın.",
      vet_not_approved: "Klinik profiliniz onaylı değilken teklif gönderilemez.",
      unknown: "İşlem gerçekleştirilemedi.",
    };
    setProposeMsg({ ok: false, text: messages[res.reason] ?? "İşlem gerçekleştirilemedi." });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Bağlantılarım</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Hayvan sahipleri bağlantı isteği gönderebilir; siz de AnimaBuddy ID ile teklif oluşturabilirsiniz. Gelen
          isteklerde sahip panelindeki görünür profil bilgileri kart olarak listelenir; kabul sonrası hayvan kayıtlarına
          erişim açılır.
        </p>
        <div className="mt-4 max-w-md">
          <AnimaBuddyIdReadonly value={profile.animaBuddyId} label="Kliniğinizin AnimaBuddy ID (paylaşım için)" />
        </div>
      </div>

      {hydrating ? (
        <p className="font-sans text-sm text-slate-600">Bağlantılar yükleniyor…</p>
      ) : null}
      {hydrateErr ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-sans text-sm text-rose-900">
          <p>{hydrateErr}</p>
          <Button type="button" size="md" variant="outline" className="mt-2" onClick={() => void refresh()}>
            Yeniden dene
          </Button>
        </div>
      ) : null}
      {actionErr ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 font-sans text-sm text-amber-950">
          {actionErr}
        </p>
      ) : null}
      {inboxErr ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 font-sans text-sm text-amber-950">
          {inboxErr}
        </p>
      ) : null}

      <section
        className="space-y-4"
        aria-labelledby="connection-requests-heading"
        aria-describedby="connection-requests-lead"
      >
        <div>
          <h2 id="connection-requests-heading" className="font-meta text-xl font-bold text-slate-900">
            Bağlantı isteği
          </h2>
          <p id="connection-requests-lead" className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
            Gelen talepleri (sahip → siz) yönetin, giden veteriner tekliflerinizi takip edin. Her kart, veritabanından
            gelen güncel sahip profil özetini gösterir.
          </p>
        </div>

        <Card className="border-2 border-primary/25 bg-gradient-to-b from-primary/[0.04] to-white p-0 shadow-md shadow-primary/10 sm:p-0">
          <div className="space-y-0">
            <div className="p-4 sm:p-5 md:p-6">
              <SubsectionBlock
                id="gelen-istekler"
                title="Gelen: hayvan sahibinin sizinle ilişki kurma isteği"
              >
                <p className="font-sans text-xs text-slate-500">
                  Eksik alanlar kartta &quot;Eklenmemiş&quot; veya kısaltılmış metinle gösterilir; profil fotoğrafı yoksa
                  baş harfler kullanılır.
                </p>
                {hydrating ? (
                  <p className="mt-2 font-sans text-sm text-slate-500">İstek listesi yükleniyor…</p>
                ) : incoming.length > 0 ? (
                  <ul className="mt-1 space-y-3">
                    {incoming.map((r) => (
                      <li key={r.id}>
                        <IncomingOwnerConnectionRequestCard
                          request={r}
                          formatWhen={formatWhen}
                          onAccept={async () => {
                            setInboxErr(null);
                            const err = await accept(r.id);
                            if (err) setInboxErr(err);
                          }}
                          onReject={async () => {
                            setInboxErr(null);
                            const err = await reject(r.id);
                            if (err) setInboxErr(err);
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <InboxEmpty message="Gelen bağlantı isteği yok. Hayvan sahipleri Veterinerler bölümünden istek gönderebilir." />
                )}
              </SubsectionBlock>
            </div>

            <div className="h-px bg-primary/15" aria-hidden />

            <div className="p-4 sm:p-5 md:p-6">
              <SubsectionBlock
                id="giden-teklifler"
                title="Giden: sizin sahibe gönderdiğiniz bağlantı teklifleri (onay bekliyor)"
              >
                <p className="font-sans text-xs text-slate-500">
                  Aşağıdaki kayıtlar sizin başlattığınız tekliflerdir; sahip onaylarsa aktif bağ oluşur.
                </p>
                {pendingOutgoing.length > 0 ? (
                  <ul className="mt-1 space-y-2">
                    {pendingOutgoing.map((o) => (
                      <li
                        key={o.id}
                        className="flex flex-col gap-0.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <span className="font-mono text-sm text-slate-800">{o.targetOwnerAnimaBuddyId}</span>
                        <span className="shrink-0 font-sans text-xs text-slate-500">
                          {formatWhen(o.createdAt)} · beklemede
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <InboxEmpty message="Bekleyen giden teklif yok. AnimaBuddy ID girerek aşağıdan yeni teklif gönderebilirsiniz." />
                )}
              </SubsectionBlock>
            </div>

            <div className="h-px bg-primary/15" aria-hidden />

            <div className="p-4 sm:p-5 md:p-6">
              <SubsectionBlock
                id="yeni-giden"
                title="Yeni giden: hayvan sahibi AnimaBuddy ID ile manuel teklif"
              >
                <p className="max-w-2xl font-sans text-xs text-slate-500">
                  Kayıtlı bir hayvan sahibinin AnimaBuddy ID’sini girerek onlara bağlantı teklifi gönderin. Sahip
                  panelinde onaylarlarsa bağ tamamlanır.
                </p>
                <div className="mt-3 flex max-w-lg flex-col gap-2 sm:flex-row sm:items-end">
                  <TextField
                    name="ab-id"
                    label="Sahip AnimaBuddy ID"
                    value={idInput}
                    onChange={(e) => {
                      setProposeMsg(null);
                      setIdInput(e.target.value);
                    }}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    size="md"
                    variant="primary"
                    onClick={() => void handlePropose()}
                    className="w-full sm:w-auto"
                  >
                    Bağlantı teklifi gönder
                  </Button>
                </div>
                {proposeMsg ? (
                  <p
                    className={proposeMsg.ok ? "mt-2 text-sm text-emerald-800" : "mt-2 text-sm text-rose-800"}
                    role="status"
                  >
                    {proposeMsg.text}
                  </p>
                ) : null}
              </SubsectionBlock>
            </div>
          </div>
        </Card>
      </section>

      <section className="space-y-2" aria-labelledby="linked-owners-heading">
        <h2 id="linked-owners-heading" className="font-meta text-xl font-bold text-slate-900">
          Aktif bağlı hayvan sahipleri
        </h2>
        <p className="max-w-2xl font-sans text-xs text-slate-500">
          Onaylanan bağlar; detay için kartı açın. Yükleme sırasında kısa bir bekleme olabilir.
        </p>
        {linkedCards.length ? (
          <ul className="mt-3 space-y-3">
            {linkedCards.map((o) => (
              <li key={o.ownerUserId}>
                <Card className="border-primary/20 p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <button
                      type="button"
                      disabled={detailLoading}
                      onClick={() => {
                        setActionErr(null);
                        void (async () => {
                          setDetailLoading(true);
                          const snap = await loadLinkedOwnerDetail(o.ownerUserId);
                          setDetailLoading(false);
                          if (!snap) {
                            setActionErr("Sahip detayı yüklenemedi veya bağlantı artık aktif değil.");
                            return;
                          }
                          setActiveOwner(snap);
                          setOwnerModalOpen(true);
                        })();
                      }}
                      className="min-w-0 flex-1 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60"
                    >
                      <p className="font-meta text-lg font-bold text-slate-900">{o.displayLabel}</p>
                      <p className="mt-0.5 font-sans text-xs text-slate-500">
                        AnimaBuddy: <span className="font-mono">{o.ownerAnimaBuddyId}</span>
                      </p>
                      {o.petNames.length ? (
                        <p className="mt-2 font-sans text-sm text-slate-700">
                          <span className="font-semibold">Hayvanlar: </span>
                          {o.petNames.join(", ")}
                        </p>
                      ) : (
                        <p className="mt-2 font-sans text-sm text-slate-500">—</p>
                      )}
                      <p className="mt-2 font-sans text-xs text-primary/90">Profil ve hayvanlar için tıklayın</p>
                    </button>
                    <Button
                      type="button"
                      size="md"
                      variant="outline"
                      className="shrink-0 border-rose-200 text-rose-900 hover:bg-rose-50"
                      onClick={(e) => {
                        e.preventDefault();
                        openUnlinkFromListCard(o);
                      }}
                    >
                      Bağlantıyı kaldır
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 font-sans text-sm text-slate-500">Henüz onaylanmış kayıt yok.</p>
        )}
      </section>

      <LinkedOwnerDetailModal
        open={ownerModalOpen && !!activeOwner}
        owner={activeOwner}
        onClose={() => {
          setOwnerModalOpen(false);
          setActiveOwner(null);
          setRegisterPetErr(null);
        }}
        onSelectPet={(p) => {
          setActivePet(p);
          setPetModalOpen(true);
        }}
        onRegisterPet={(p) => {
          if (!activeOwner) return;
          void registerPetAsPatient(activeOwner.ownerUserId, p.id);
        }}
        registerPetBusyId={registerPetBusyId}
        registerPetError={registerPetErr}
        registeredLinkedPetIds={registeredLinkedPetIds}
        onRequestUnlink={
          activeOwner
            ? () => {
                const label = activeOwner.ownerName.trim() || activeOwner.ownerAnimaBuddyId;
                setOwnerModalOpen(false);
                setActiveOwner(null);
                setRegisterPetErr(null);
                openUnlinkDialog(activeOwner.ownerUserId, label);
              }
            : undefined
        }
      />
      <RemoveLinkedOwnerDialog
        open={!!unlinkTarget}
        ownerDisplayLabel={unlinkTarget?.displayLabel ?? ""}
        onClose={() => setUnlinkTarget(null)}
        onConfirm={async (removeLinkedPatientRecords) => {
          if (!unlinkTarget) return "İşlem başlatılamadı.";
          return await removeLinkedOwnerConnection(unlinkTarget.ownerUserId, removeLinkedPatientRecords);
        }}
      />
      <LinkedPetDetailModal
        open={petModalOpen && !!activePet}
        pet={activePet}
        ownerUserId={activeOwner?.ownerUserId ?? null}
        onClose={() => {
          setPetModalOpen(false);
          setActivePet(null);
          setRegisterPetErr(null);
        }}
        onRegisterAsPatient={
          activeOwner && activePet
            ? () => void registerPetAsPatient(activeOwner.ownerUserId, activePet.id, { navigateToPatient: true })
            : undefined
        }
        registerBusy={Boolean(activePet && registerPetBusyId === activePet.id)}
        registerError={registerPetErr}
        petAlreadyRegistered={activePet ? registeredLinkedPetIds.has(activePet.id) : false}
      />
    </div>
  );
}
