'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Beer,
  Plus,
  KeyRound,
  Users,
  Globe,
  Lock,
  Loader2,
  ArrowRight,
  Crown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchBar } from '@/components/encyclopedia/search-bar';
import { CreateTavernModal } from '@/components/taverns/create-tavern-modal';
import { JoinByCodeModal } from '@/components/taverns/join-by-code-modal';
import { useAuth } from '@/lib/hooks/use-auth';
import {
  TAVERN_ROLE_LABELS,
  useMyTaverns,
  usePublicTaverns,
  type TavernResponse,
} from '@/lib/api/taverns';

type DirectoryTab = 'my' | 'public';

export default function TavernsDirectoryPage() {
  const router = useRouter();
  const { isDM } = useAuth();
  const [activeTab, setActiveTab] = useState<DirectoryTab>('my');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const { data: myTaverns = [], isLoading: loadingMy } = useMyTaverns(true);
  const { data: publicTaverns = [], isLoading: loadingPublic } = usePublicTaverns();

  const sourceList = activeTab === 'my' ? myTaverns : publicTaverns;
  const isLoading = activeTab === 'my' ? loadingMy : loadingPublic;

  const filteredTaverns = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sourceList;
    return sourceList.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q))
    );
  }, [sourceList, search]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container max-w-7xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-400">
              <Beer className="w-5 h-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Comunidades Homebrew
              </span>
            </div>
            <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground">
              Tabernas
            </h1>
            <p className="text-sm text-muted-foreground">
              Explore compêndios criados pela comunidade, colabore como Bebum ou gerencie suas próprias criações homebrew.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setJoinOpen(true)}
              className="border-amber-600/40 text-amber-300 hover:bg-amber-950/40"
            >
              <KeyRound className="w-4 h-4 mr-2" />
              Entrar por Código
            </Button>

            {isDM && (
              <Button
                type="button"
                onClick={() => setCreateOpen(true)}
                data-testid="create-tavern-button"
                className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-serif font-bold shadow-sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Criar Taberna
              </Button>
            )}
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={activeTab === 'my' ? 'default' : 'outline'}
              onClick={() => setActiveTab('my')}
              className={
                activeTab === 'my'
                  ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                  : 'border-border/70'
              }
            >
              Minhas Tabernas ({myTaverns.length})
            </Button>
            <Button
              type="button"
              variant={activeTab === 'public' ? 'default' : 'outline'}
              onClick={() => setActiveTab('public')}
              className={
                activeTab === 'public'
                  ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                  : 'border-border/70'
              }
            >
              Explorar Tabernas Públicas ({publicTaverns.length})
            </Button>
          </div>

          <div className="w-full sm:w-80">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Buscar taberna por nome..."
            />
          </div>
        </div>

        {/* Directory Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
            Carregando Tabernas...
          </div>
        ) : filteredTaverns.length === 0 ? (
          <Card className="border-border/60 bg-card/60">
            <CardContent className="py-14 text-center space-y-3">
              <Beer className="w-10 h-10 text-amber-400/60 mx-auto" />
              <h2 className="text-lg font-serif font-semibold">
                {activeTab === 'my'
                  ? 'Você ainda não participa de nenhuma Taberna'
                  : 'Nenhuma Taberna pública encontrada'}
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {activeTab === 'my'
                  ? 'Explore as Tabernas Públicas, entre com um código de convite ou crie a sua própria Taberna no Modo Mestre.'
                  : 'Tente ajustar o termo de busca ou crie uma nova Taberna pública.'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTaverns.map((tavern) => (
              <TavernCard key={tavern.id} tavern={tavern} />
            ))}
          </div>
        )}
      </div>

      <CreateTavernModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => router.push(`/taverns/${id}`)}
      />

      <JoinByCodeModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
      />
    </div>
  );
}

function TavernCard({ tavern }: { tavern: TavernResponse }) {
  return (
    <Link href={`/taverns/${tavern.id}`} className="group block">
      <Card className="h-full border-border/60 bg-card hover:border-amber-500/50 transition-all hover:-translate-y-0.5 shadow-sm flex flex-col justify-between">
        <CardHeader className="pb-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-lg font-serif text-foreground group-hover:text-amber-300 transition-colors">
              {tavern.name}
            </CardTitle>
            <Badge
              variant="outline"
              className={
                tavern.visibility === 'PUBLIC'
                  ? 'border-emerald-500/40 text-emerald-300 text-[11px] shrink-0'
                  : 'border-amber-500/40 text-amber-300 text-[11px] shrink-0'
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
          </div>

          {tavern.myRole && tavern.myStatus === 'APPROVED' && (
            <div>
              <Badge variant="secondary" className="text-[11px] bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {tavern.myRole === 'BARKEEPER' && <Crown className="w-3 h-3 mr-1" />}
                {TAVERN_ROLE_LABELS[tavern.myRole]}
              </Badge>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground line-clamp-3 min-h-[2.5rem]">
            {tavern.description || 'Sem descrição informada pelo Taberneiro.'}
          </p>

          <div className="flex items-center justify-between pt-3 border-t border-border/40 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-400" />
              {tavern.collaboratorCount} / 100 colaboradores
            </span>
            <span className="inline-flex items-center gap-1 text-amber-400 font-medium group-hover:translate-x-0.5 transition-transform">
              Abrir
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
