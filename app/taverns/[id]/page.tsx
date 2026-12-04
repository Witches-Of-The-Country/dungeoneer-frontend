'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Beer,
  Plus,
  Trash2,
  UserPlus,
  Clock,
  Globe,
  Lock,
  Loader2,
  Shield,
  Sparkles,
  Award,
  Package,
  Users,
  GitBranch,
  Flame,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SearchBar } from '@/components/encyclopedia/search-bar';
import { ReferenceCard } from '@/components/encyclopedia/reference-card';
import { ReferenceCardSkeleton } from '@/components/encyclopedia/reference-card-skeleton';
import { EmptySearchResults } from '@/components/encyclopedia/empty-search-results';
import { SpellDetailModal } from '@/components/encyclopedia/spell-detail-modal';
import { FeatDetailModal } from '@/components/encyclopedia/feat-detail-modal';
import { ItemDetailModal } from '@/components/encyclopedia/item-detail-modal';
import { ClassDetailModal } from '@/components/encyclopedia/class-detail-modal';
import { LineageDetailModal } from '@/components/encyclopedia/lineage-detail-modal';
import {
  CreateHomebrewDialog,
  type HomebrewCategory,
} from '@/components/homebrew/create-homebrew-dialog';
import { TavernModerationTab } from '@/components/taverns/tavern-moderation-tab';
import { TavernMembersTab } from '@/components/taverns/tavern-members-tab';
import { useAuth } from '@/lib/hooks/use-auth';
import {
  canDeleteTavern,
  canManageTavern,
  canSubmitHomebrew,
  TAVERN_ROLE_LABELS,
  useDeleteTavern,
  useDeleteTavernHomebrewEntry,
  useJoinTavern,
  useTavern,
  useTavernHomebrew,
  type TavernHomebrewCategory,
  type TavernHomebrewEntryResponse,
} from '@/lib/api/taverns';
import type { ArchetypeSummary, Feat, Item, LineageSummary, Spell } from '@/lib/api/encyclopedia';

type MainSection = 'catalog' | 'moderation' | 'members';

const CATEGORY_TABS: Array<{
  id: HomebrewCategory;
  apiCategory: TavernHomebrewCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'spells', apiCategory: 'spells', label: 'Magias', icon: Sparkles },
  { id: 'feats', apiCategory: 'feats', label: 'Talentos', icon: Award },
  { id: 'items', apiCategory: 'items', label: 'Itens', icon: Package },
  { id: 'classes', apiCategory: 'archetypes', label: 'Classes', icon: Shield },
  { id: 'subclasses', apiCategory: 'subclasses', label: 'Subclasses', icon: GitBranch },
  { id: 'lineages', apiCategory: 'lineages', label: 'Linhagens', icon: Users },
  { id: 'status-effects', apiCategory: 'status-effects', label: 'Efeitos de Status', icon: Flame },
];

export default function TavernDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const tavernId = params?.id ?? '';
  const { user } = useAuth();

  const [section, setSection] = useState<MainSection>('catalog');
  const [activeCat, setActiveCat] = useState<HomebrewCategory>('spells');
  const [search, setSearch] = useState('');
  const [selectedModuleTag, setSelectedModuleTag] = useState<string>('');
  const [onlyMine, setOnlyMine] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TavernHomebrewEntryResponse | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<TavernHomebrewEntryResponse | null>(null);
  const [confirmDeleteTavernOpen, setConfirmDeleteTavernOpen] = useState(false);

  const { data: tavern, isLoading: loadingTavern, isError } = useTavern(tavernId);

  const activeApiCategory =
    CATEGORY_TABS.find((c) => c.id === activeCat)?.apiCategory ?? 'spells';

  const { data: entries = [], isLoading: loadingEntries } = useTavernHomebrew(
    tavernId,
    {
      category: activeApiCategory,
      moduleTag: selectedModuleTag || undefined,
      q: search || undefined,
      limit: 100,
    },
    Boolean(tavern)
  );

  const joinMutation = useJoinTavern();
  const deleteTavernMutation = useDeleteTavern();
  const deleteEntryMutation = useDeleteTavernHomebrewEntry();

  const canManage = canManageTavern(tavern?.myRole, tavern?.myStatus);
  const canDelete = canDeleteTavern(tavern?.myRole, tavern?.myStatus);
  const canSubmit = canSubmitHomebrew(tavern?.myStatus);

  const availableModuleTags = useMemo(() => {
    const tags = new Set<string>();
    entries.forEach((e) => {
      if (e.moduleTag) tags.add(e.moduleTag);
    });
    return Array.from(tags).sort();
  }, [entries]);

  const visibleEntries = useMemo(() => {
    if (!onlyMine || !user?.id) return entries;
    return entries.filter((e) => e.authorId === user.id);
  }, [entries, onlyMine, user]);

  const canModifyEntry = (entry: TavernHomebrewEntryResponse) => {
    if (!tavern || tavern.myStatus !== 'APPROVED') return false;
    if (canManage) return true;
    return Boolean(user?.id && entry.authorId === user.id);
  };

  const handleEditEntry = (entry: TavernHomebrewEntryResponse) => {
    setEditingEntry(entry);
  };

  const handleDeleteEntry = async (entry: TavernHomebrewEntryResponse) => {
    try {
      await deleteEntryMutation.mutateAsync({
        tavernId,
        category: entry.category,
        entryId: entry.id,
      });
      toast.success('Entrada homebrew removida da Taberna.');
    } catch {
      // Handled by apiFetch
    }
  };

  const handleConfirmDeleteTavern = async () => {
    try {
      await deleteTavernMutation.mutateAsync(tavernId);
      toast.success('Taberna excluída com sucesso.');
      router.push('/taverns');
    } catch {
      // Handled by apiFetch
    }
  };

  if (loadingTavern) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
        Carregando Taberna...
      </div>
    );
  }

  if (isError || !tavern) {
    return (
      <div className="container max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Beer className="w-10 h-10 text-amber-400/60 mx-auto" />
        <h1 className="text-2xl font-serif font-bold">Taberna não encontrada</h1>
        <p className="text-sm text-muted-foreground">
          Esta Taberna pode ser privada ou ter sido encerrada pelo Taberneiro.
        </p>
        <Button asChild variant="outline">
          <Link href="/taverns">Voltar para Tabernas</Link>
        </Button>
      </div>
    );
  }

  const editingData = editingEntry
    ? {
        ...(editingEntry.data as Record<string, unknown>),
        id: editingEntry.id,
        moduleTag: editingEntry.moduleTag,
        moderationStatus: editingEntry.moderationStatus,
      }
    : undefined;

  const selectedData = selectedEntry
    ? ({
        ...(selectedEntry.data as Record<string, unknown>),
        id: selectedEntry.id,
        ruleset: 'HOMEBREW',
      } as Record<string, unknown>)
    : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container max-w-7xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-2">
            <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
              <Link href="/taverns">
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Voltar às Tabernas
              </Link>
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              <Beer className="w-6 h-6 text-amber-400" />
              <h1 className="text-3xl font-serif font-bold text-foreground">{tavern.name}</h1>
              <Badge
                variant="outline"
                className={
                  tavern.visibility === 'PUBLIC'
                    ? 'border-emerald-500/40 text-emerald-300'
                    : 'border-amber-500/40 text-amber-300'
                }
              >
                {tavern.visibility === 'PUBLIC' ? (
                  <>
                    <Globe className="w-3 h-3 mr-1" />
                    Pública
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3 mr-1" />
                    Privada
                  </>
                )}
              </Badge>
              {tavern.myRole && tavern.myStatus === 'APPROVED' && (
                <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {TAVERN_ROLE_LABELS[tavern.myRole]}
                </Badge>
              )}
            </div>

            {tavern.description && (
              <p className="text-sm text-muted-foreground max-w-2xl">{tavern.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tavern.myStatus === 'PENDING' && (
              <Badge variant="outline" className="border-amber-500/50 text-amber-300 px-3 py-1.5 text-xs">
                <Clock className="w-3.5 h-3.5 mr-1.5" />
                Solicitação pendente
              </Badge>
            )}

            {!tavern.myStatus && tavern.visibility === 'PUBLIC' && (
              <Button
                type="button"
                disabled={joinMutation.isPending}
                onClick={() =>
                  joinMutation
                    .mutateAsync({ tavernId: tavern.id })
                    .then(() => toast.success('Solicitação enviada como Bebum!'))
                }
                className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-serif font-bold"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Solicitar entrada como Bebum
              </Button>
            )}

            {canSubmit && (
              <Button
                type="button"
                onClick={() => setCreateOpen(true)}
                data-testid="submit-homebrew-button"
                className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-serif font-bold"
              >
                <Plus className="w-4 h-4 mr-2" />
                Submeter Homebrew
              </Button>
            )}

            {canDelete && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDeleteTavernOpen(true)}
                data-testid="delete-tavern-button"
                className="border-red-600/40 text-red-300 hover:bg-red-950/40"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Excluir Taberna
              </Button>
            )}
          </div>
        </div>

        {/* Main Section Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={section === 'catalog' ? 'default' : 'outline'}
            onClick={() => setSection('catalog')}
            className={
              section === 'catalog'
                ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                : 'border-border/70'
            }
          >
            Catálogo Homebrew
          </Button>
          {canManage && (
            <Button
              type="button"
              variant={section === 'moderation' ? 'default' : 'outline'}
              onClick={() => setSection('moderation')}
              className={
                section === 'moderation'
                  ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                  : 'border-border/70'
              }
            >
              Fila de Moderação
            </Button>
          )}
          {tavern.myStatus === 'APPROVED' && (
            <Button
              type="button"
              variant={section === 'members' ? 'default' : 'outline'}
              onClick={() => setSection('members')}
              className={
                section === 'members'
                  ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                  : 'border-border/70'
              }
            >
              Membros &amp; Solicitações ({tavern.collaboratorCount} / 100)
            </Button>
          )}
        </div>

        {/* Section Content */}
        {section === 'moderation' && canManage && <TavernModerationTab tavernId={tavern.id} />}
        {section === 'members' && tavern.myStatus === 'APPROVED' && (
          <TavernMembersTab tavern={tavern} />
        )}

        {section === 'catalog' && (
          <div className="space-y-5">
            {/* 7 Category Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-border/50 pb-3">
              {CATEGORY_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeCat === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveCat(tab.id);
                      setSelectedEntry(null);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      isActive
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                        : 'border-border/60 bg-card/60 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Search, moduleTag chips & Minhas Submissões */}
            <div className="space-y-3 bg-card/60 p-4 rounded-xl border border-border/60">
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex-1">
                  <SearchBar
                    value={search}
                    onChange={setSearch}
                    placeholder="Buscar criação homebrew na Taberna..."
                  />
                </div>
                {canSubmit && (
                  <Button
                    type="button"
                    size="sm"
                    variant={onlyMine ? 'default' : 'outline'}
                    onClick={() => setOnlyMine((prev) => !prev)}
                    className={
                      onlyMine
                        ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                        : 'border-border/70'
                    }
                  >
                    Minhas Submissões
                  </Button>
                )}
              </div>

              {availableModuleTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground mr-1">Módulos:</span>
                  <button
                    type="button"
                    onClick={() => setSelectedModuleTag('')}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] border ${
                      selectedModuleTag === ''
                        ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                        : 'border-border/60 text-muted-foreground'
                    }`}
                  >
                    Todos
                  </button>
                  {availableModuleTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setSelectedModuleTag((prev) => (prev === tag ? '' : tag))
                      }
                      className={`px-2.5 py-0.5 rounded-full text-[11px] border ${
                        selectedModuleTag === tag
                          ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                          : 'border-border/60 text-muted-foreground'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Entries Grid */}
            {loadingEntries ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <ReferenceCardSkeleton key={idx} />
                ))}
              </div>
            ) : visibleEntries.length === 0 ? (
              <EmptySearchResults
                onReset={() => {
                  setSearch('');
                  setSelectedModuleTag('');
                  setOnlyMine(false);
                }}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleEntries.map((entry) => {
                  const data = (entry.data || {}) as Record<string, unknown>;
                  const title = String(data.name || 'Sem nome');
                  const subtitle = typeof data.nameEn === 'string' ? data.nameEn : undefined;
                  const description =
                    typeof data.description === 'string' ? data.description : undefined;
                  const allowed = canModifyEntry(entry);

                  return (
                    <ReferenceCard
                      key={entry.id}
                      title={title}
                      subtitle={subtitle}
                      ruleset="HOMEBREW"
                      description={description}
                      moderationStatus={entry.moderationStatus}
                      moduleTag={entry.moduleTag}
                      canEdit={allowed}
                      canDelete={allowed}
                      onEdit={() => handleEditEntry(entry)}
                      onDelete={() => handleDeleteEntry(entry)}
                      onClick={() => setSelectedEntry(entry)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Homebrew Dialog */}
      <CreateHomebrewDialog
        open={createOpen || Boolean(editingEntry)}
        tavernId={tavern.id}
        category={activeCat}
        editEntity={editingData}
        defaultModuleTag={selectedModuleTag || undefined}
        userRole={tavern.myRole}
        onClose={() => {
          setCreateOpen(false);
          setEditingEntry(null);
        }}
      />

      {/* Detail Modals */}
      {selectedEntry && activeCat === 'spells' && (
        <SpellDetailModal
          spell={selectedData as unknown as Spell}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          canEdit={canModifyEntry(selectedEntry)}
          canDelete={canModifyEntry(selectedEntry)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onEdit={() => handleEditEntry(selectedEntry)}
          onDelete={() => handleDeleteEntry(selectedEntry)}
        />
      )}
      {selectedEntry && activeCat === 'feats' && (
        <FeatDetailModal
          feat={selectedData as unknown as Feat}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          canEdit={canModifyEntry(selectedEntry)}
          canDelete={canModifyEntry(selectedEntry)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onEdit={() => handleEditEntry(selectedEntry)}
          onDelete={() => handleDeleteEntry(selectedEntry)}
        />
      )}
      {selectedEntry && activeCat === 'items' && (
        <ItemDetailModal
          item={selectedData as unknown as Item}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          canEdit={canModifyEntry(selectedEntry)}
          canDelete={canModifyEntry(selectedEntry)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onEdit={() => handleEditEntry(selectedEntry)}
          onDelete={() => handleDeleteEntry(selectedEntry)}
        />
      )}
      {selectedEntry && activeCat === 'classes' && (
        <ClassDetailModal
          archetype={selectedData as unknown as ArchetypeSummary}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          canEdit={canModifyEntry(selectedEntry)}
          canDelete={canModifyEntry(selectedEntry)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onEdit={() => handleEditEntry(selectedEntry)}
          onDelete={() => handleDeleteEntry(selectedEntry)}
        />
      )}
      {selectedEntry && activeCat === 'lineages' && (
        <LineageDetailModal
          lineage={selectedData as unknown as LineageSummary}
          open={Boolean(selectedEntry)}
          onClose={() => setSelectedEntry(null)}
          canEdit={canModifyEntry(selectedEntry)}
          canDelete={canModifyEntry(selectedEntry)}
          moderationStatus={selectedEntry.moderationStatus}
          moduleTag={selectedEntry.moduleTag}
          onEdit={() => handleEditEntry(selectedEntry)}
          onDelete={() => handleDeleteEntry(selectedEntry)}
        />
      )}

      {/* Soft-Delete Confirmation Modal (BARKEEPER only) */}
      <Dialog open={confirmDeleteTavernOpen} onOpenChange={setConfirmDeleteTavernOpen}>
        <DialogContent className="max-w-md bg-slate-950 border-red-900/60 text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-lg font-serif text-red-300">
              Excluir Taberna
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Tem certeza que deseja encerrar a Taberna &ldquo;{tavern.name}&rdquo;? Esta ação removerá o acesso ao diretório e catálogo da Taberna.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteTavernOpen(false)}
              className="border-slate-700 text-slate-300"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={deleteTavernMutation.isPending}
              onClick={handleConfirmDeleteTavern}
              className="bg-red-600 hover:bg-red-500 text-white"
            >
              Confirmar Exclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
