'use client';

import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, X, Loader2, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SpellDetailModal } from '@/components/encyclopedia/spell-detail-modal';
import { FeatDetailModal } from '@/components/encyclopedia/feat-detail-modal';
import { ItemDetailModal } from '@/components/encyclopedia/item-detail-modal';
import { ClassDetailModal } from '@/components/encyclopedia/class-detail-modal';
import { LineageDetailModal } from '@/components/encyclopedia/lineage-detail-modal';
import { UserIdentityBadge } from '@/components/taverns/user-identity-badge';
import { useUserSummaries } from '@/lib/api/auth';
import {
  MODERATION_STATUS_LABELS,
  useApproveHomebrewEntry,
  useRejectHomebrewEntry,
  useTavernPendingQueue,
  type TavernHomebrewEntryResponse,
} from '@/lib/api/taverns';
import type { ArchetypeSummary, Feat, Item, LineageSummary, Spell } from '@/lib/api/encyclopedia';

const CATEGORY_LABELS: Record<string, string> = {
  spells: 'Magia',
  feats: 'Talento',
  items: 'Item',
  archetypes: 'Classe',
  classes: 'Classe',
  subclasses: 'Subclasse',
  lineages: 'Linhagem',
  'status-effects': 'Efeito de Status',
};

export interface TavernModerationTabProps {
  tavernId: string;
}

export function TavernModerationTab({ tavernId }: TavernModerationTabProps) {
  const { data: queue, isLoading } = useTavernPendingQueue(tavernId, true);
  const approveMutation = useApproveHomebrewEntry();
  const rejectMutation = useRejectHomebrewEntry();
  const [selectedEntry, setSelectedEntry] = useState<TavernHomebrewEntryResponse | null>(null);

  const allPending: TavernHomebrewEntryResponse[] = useMemo(
    () =>
      queue
        ? [
            ...(queue.spells || []),
            ...(queue.feats || []),
            ...(queue.items || []),
            ...(queue.archetypes || []),
            ...(queue.subclasses || []),
            ...(queue.lineages || []),
            ...(queue.statusEffects || []),
          ]
        : [],
    [queue]
  );

  const authorIds = useMemo(() => allPending.map((e) => e.authorId), [allPending]);
  const { usersById } = useUserSummaries(authorIds);

  const isModerating = approveMutation.isPending || rejectMutation.isPending;

  const handleApprove = async (entry: TavernHomebrewEntryResponse) => {
    const name = String(((entry.data || {}) as Record<string, unknown>).name || 'Entrada');
    await approveMutation.mutateAsync({
      tavernId,
      category: entry.category,
      entryId: entry.id,
    });
    toast.success(`"${name}" aprovado e publicado!`);
    if (selectedEntry?.id === entry.id) {
      setSelectedEntry(null);
    }
  };

  const handleReject = async (entry: TavernHomebrewEntryResponse) => {
    const name = String(((entry.data || {}) as Record<string, unknown>).name || 'Entrada');
    await rejectMutation.mutateAsync({
      tavernId,
      category: entry.category,
      entryId: entry.id,
    });
    toast.success(`"${name}" rejeitado.`);
    if (selectedEntry?.id === entry.id) {
      setSelectedEntry(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
        Carregando fila de moderação...
      </div>
    );
  }

  if (allPending.length === 0) {
    return (
      <Card className="bg-slate-950/80 border-amber-900/40">
        <CardContent className="py-10 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-amber-400/70 mx-auto" />
          <p className="text-base font-serif text-amber-100">
            Fila de moderação limpa!
          </p>
          <p className="text-xs text-slate-400">
            Nenhuma criação homebrew aguardando aprovação no momento.
          </p>
        </CardContent>
      </Card>
    );
  }

  const selectedData = selectedEntry
    ? ({
        ...(selectedEntry.data as Record<string, unknown>),
        id: selectedEntry.id,
        ruleset: 'HOMEBREW',
      } as Record<string, unknown>)
    : null;

  const selectedCategory = selectedEntry?.category;
  const isGenericModal =
    selectedEntry &&
    selectedCategory !== 'spells' &&
    selectedCategory !== 'feats' &&
    selectedCategory !== 'items' &&
    selectedCategory !== 'archetypes' &&
    selectedCategory !== 'classes' &&
    selectedCategory !== 'lineages';

  return (
    <div className="space-y-3">
      {allPending.map((entry) => {
        const data = (entry.data || {}) as Record<string, unknown>;
        const name = String(data.name || 'Sem nome');
        const description = typeof data.description === 'string' ? data.description : '';
        const catLabel = CATEGORY_LABELS[entry.category] || entry.category;

        return (
          <Card
            key={`${entry.category}-${entry.id}`}
            role="button"
            tabIndex={0}
            onClick={() => setSelectedEntry(entry)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedEntry(entry);
              }
            }}
            className="bg-slate-950/80 border-amber-900/40 cursor-pointer hover:border-amber-500/50 transition-all"
          >
            <CardHeader className="pb-2 flex flex-row items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base font-serif text-amber-100">
                    {name}
                  </CardTitle>
                  <Badge variant="outline" className="border-amber-500/40 text-amber-300 text-xs">
                    {catLabel}
                  </Badge>
                  {entry.moduleTag && (
                    <Badge variant="outline" className="border-sky-500/40 text-sky-300 text-xs">
                      {entry.moduleTag}
                    </Badge>
                  )}
                </div>
                <UserIdentityBadge
                  userId={entry.authorId}
                  summary={usersById.get(entry.authorId)}
                />
              </div>

              <div
                className="flex items-center gap-2 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type="button"
                  size="sm"
                  disabled={isModerating}
                  onClick={() => handleApprove(entry)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                >
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Aprovar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isModerating}
                  onClick={() => handleReject(entry)}
                  className="border-red-600/40 text-red-300 hover:bg-red-950/40 text-xs"
                >
                  <X className="w-3.5 h-3.5 mr-1" />
                  Rejeitar
                </Button>
              </div>
            </CardHeader>

            {description && (
              <CardContent className="pt-0">
                <p className="text-xs text-slate-300 line-clamp-3 whitespace-pre-line">
                  {description}
                </p>
              </CardContent>
            )}
          </Card>
        );
      })}

      {/* Category Detail Modals with Approve / Reject for PENDING */}
      {selectedEntry && selectedCategory === 'spells' && (
        <SpellDetailModal
          spell={selectedData as unknown as Spell}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onApprove={() => handleApprove(selectedEntry)}
          onReject={() => handleReject(selectedEntry)}
          isModerating={isModerating}
        />
      )}
      {selectedEntry && selectedCategory === 'feats' && (
        <FeatDetailModal
          feat={selectedData as unknown as Feat}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onApprove={() => handleApprove(selectedEntry)}
          onReject={() => handleReject(selectedEntry)}
          isModerating={isModerating}
        />
      )}
      {selectedEntry && selectedCategory === 'items' && (
        <ItemDetailModal
          item={selectedData as unknown as Item}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onApprove={() => handleApprove(selectedEntry)}
          onReject={() => handleReject(selectedEntry)}
          isModerating={isModerating}
        />
      )}
      {selectedEntry && (selectedCategory === 'archetypes' || selectedCategory === 'classes') && (
        <ClassDetailModal
          archetype={selectedData as unknown as ArchetypeSummary}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onApprove={() => handleApprove(selectedEntry)}
          onReject={() => handleReject(selectedEntry)}
          isModerating={isModerating}
        />
      )}
      {selectedEntry && selectedCategory === 'lineages' && (
        <LineageDetailModal
          lineage={selectedData as unknown as LineageSummary}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onApprove={() => handleApprove(selectedEntry)}
          onReject={() => handleReject(selectedEntry)}
          isModerating={isModerating}
        />
      )}

      {isGenericModal && selectedEntry && (
        <Dialog open={Boolean(selectedEntry)} onOpenChange={(val) => !val && setSelectedEntry(null)}>
          <DialogContent className="max-w-xl bg-slate-950 border-amber-900/60 text-slate-100 max-h-[85vh] overflow-y-auto">
            <DialogHeader className="pb-3 border-b border-amber-950/60">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <DialogTitle className="text-xl font-serif text-amber-100">
                    {String((selectedData?.name as string) || 'Sem nome')}
                  </DialogTitle>
                  {typeof selectedData?.nameEn === 'string' && selectedData.nameEn !== selectedData.name && (
                    <DialogDescription className="text-xs text-slate-400 italic mt-0.5">
                      {selectedData.nameEn}
                    </DialogDescription>
                  )}
                </div>
                {selectedEntry.moderationStatus === 'PENDING' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      disabled={isModerating}
                      onClick={() => handleApprove(selectedEntry)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                    >
                      <Check className="w-3.5 h-3.5 mr-1" />
                      Aprovar
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isModerating}
                      onClick={() => handleReject(selectedEntry)}
                      className="border-red-600/40 text-red-300 hover:bg-red-950/40 text-xs"
                    >
                      <X className="w-3.5 h-3.5 mr-1" />
                      Rejeitar
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2">
                <Badge variant="outline" className="border-amber-500/40 text-amber-300 text-xs">
                  {CATEGORY_LABELS[selectedEntry.category] || selectedEntry.category}
                </Badge>
                <Badge variant="outline" className="border-amber-500/40 text-amber-300 text-xs">
                  {MODERATION_STATUS_LABELS[selectedEntry.moderationStatus]}
                </Badge>
                {selectedEntry.moduleTag && (
                  <Badge variant="outline" className="border-sky-500/40 text-sky-300 text-xs">
                    {selectedEntry.moduleTag}
                  </Badge>
                )}
              </div>
            </DialogHeader>

            <div className="space-y-3 py-2 text-sm text-slate-300 whitespace-pre-line">
              {typeof selectedData?.description === 'string' && selectedData.description
                ? selectedData.description
                : 'Sem descrição detalhada.'}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
