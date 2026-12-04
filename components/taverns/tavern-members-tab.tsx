'use client';

import React, { useMemo } from 'react';
import { toast } from 'sonner';
import {
  Check,
  X,
  Copy,
  RefreshCw,
  ShieldCheck,
  UserMinus,
  Users,
  Crown,
  Loader2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UserIdentityBadge } from '@/components/taverns/user-identity-badge';
import { useUserSummaries } from '@/lib/api/auth';
import {
  canManageTavern,
  TAVERN_ROLE_LABELS,
  useApproveMember,
  useDemoteMember,
  usePromoteMember,
  useRegenerateInviteCode,
  useRejectMember,
  useRemoveMember,
  useTavernMembers,
  type TavernResponse,
} from '@/lib/api/taverns';

export interface TavernMembersTabProps {
  tavern: TavernResponse;
}

export function TavernMembersTab({ tavern }: TavernMembersTabProps) {
  const canManage = canManageTavern(tavern.myRole, tavern.myStatus);
  const { data: members = [], isLoading } = useTavernMembers(
    tavern.id,
    tavern.myStatus === 'APPROVED'
  );
  const memberUserIds = useMemo(() => members.map((m) => m.userId), [members]);
  const { usersById } = useUserSummaries(memberUserIds);

  const approveMutation = useApproveMember();
  const rejectMutation = useRejectMember();
  const promoteMutation = usePromoteMember();
  const demoteMutation = useDemoteMember();
  const removeMutation = useRemoveMember();
  const regenerateMutation = useRegenerateInviteCode();

  const pendingRequests = members.filter((m) => m.status === 'PENDING');
  const approvedMembers = members.filter((m) => m.status === 'APPROVED');

  const handleCopyCode = async () => {
    if (!tavern.inviteCode) return;
    try {
      await navigator.clipboard.writeText(tavern.inviteCode);
      toast.success('Código de convite copiado!');
    } catch {
      toast.error('Não foi possível copiar o código.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
        Carregando membros da Taberna...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Collaborator cap & Invite Code */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-slate-950/80 border-amber-900/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-serif text-amber-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              Capacidade de Colaboradores
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-2xl font-bold text-slate-100">
              {tavern.collaboratorCount} / 100
            </span>
            <Badge variant="outline" className="border-amber-500/40 text-amber-300 text-xs">
              Colaboradores ativos
            </Badge>
          </CardContent>
        </Card>

        {canManage && (
          <Card className="bg-slate-950/80 border-amber-900/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-serif text-amber-200">
                Código de Convite
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-2">
              <code className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-amber-300 font-mono text-sm">
                {tavern.inviteCode || 'Sem código'}
              </code>
              <div className="flex items-center gap-2">
                {tavern.inviteCode && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyCode}
                    className="border-slate-700 text-slate-200 text-xs"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" />
                    Copiar
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={regenerateMutation.isPending}
                  onClick={() =>
                    regenerateMutation
                      .mutateAsync(tavern.id)
                      .then(() => toast.success('Novo código de convite gerado!'))
                  }
                  className="border-amber-600/40 text-amber-300 hover:bg-amber-950/40 text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1" />
                  Regenerar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Pending Join Requests */}
      {canManage && (
        <Card className="bg-slate-950/80 border-amber-900/40">
          <CardHeader>
            <CardTitle className="text-base font-serif text-amber-200">
              Solicitações Pendentes ({pendingRequests.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingRequests.length === 0 ? (
              <p className="text-sm text-slate-400">
                Nenhuma solicitação pendente no momento.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-800 bg-slate-900/60"
                  >
                    <UserIdentityBadge
                      userId={req.userId}
                      summary={usersById.get(req.userId)}
                      subtitle="Solicitou entrada como Bebum"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={approveMutation.isPending}
                        onClick={() =>
                          approveMutation
                            .mutateAsync({ tavernId: tavern.id, memberId: req.id })
                            .then(() => toast.success('Bebum aprovado na Taberna!'))
                        }
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Aprovar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={rejectMutation.isPending}
                        onClick={() =>
                          rejectMutation
                            .mutateAsync({ tavernId: tavern.id, memberId: req.id })
                            .then(() => toast.success('Solicitação rejeitada.'))
                        }
                        className="border-red-600/40 text-red-300 hover:bg-red-950/40 text-xs"
                      >
                        <X className="w-3.5 h-3.5 mr-1" />
                        Rejeitar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Approved Members */}
      <Card className="bg-slate-950/80 border-amber-900/40">
        <CardHeader>
          <CardTitle className="text-base font-serif text-amber-200">
            Membros Ativos ({approvedMembers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {approvedMembers.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhum membro encontrado.</p>
          ) : (
            <div className="space-y-2">
              {approvedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-800 bg-slate-900/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserIdentityBadge
                      userId={member.userId}
                      summary={usersById.get(member.userId)}
                    />
                    <Badge
                      variant="outline"
                      className={
                        member.role === 'BARKEEPER'
                          ? 'border-amber-500/50 text-amber-300 bg-amber-500/10'
                          : member.role === 'WAITER'
                          ? 'border-sky-500/50 text-sky-300 bg-sky-500/10'
                          : 'border-slate-600 text-slate-300'
                      }
                    >
                      {member.role === 'BARKEEPER' && <Crown className="w-3 h-3 mr-1" />}
                      {TAVERN_ROLE_LABELS[member.role]}
                    </Badge>
                  </div>

                  {canManage && member.role !== 'BARKEEPER' && (
                    <div className="flex items-center gap-2">
                      {tavern.myRole === 'BARKEEPER' &&
                        (member.role === 'DRUNKARD' ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={promoteMutation.isPending}
                            onClick={() =>
                              promoteMutation
                                .mutateAsync({ tavernId: tavern.id, memberId: member.id })
                                .then(() => toast.success('Membro promovido a Garçom!'))
                            }
                            className="border-sky-600/40 text-sky-300 hover:bg-sky-950/40 text-xs"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                            Promover a Garçom
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={demoteMutation.isPending}
                            onClick={() =>
                              demoteMutation
                                .mutateAsync({ tavernId: tavern.id, memberId: member.id })
                                .then(() => toast.success('Garçom rebaixado para Bebum.'))
                            }
                            className="border-amber-600/40 text-amber-300 hover:bg-amber-950/40 text-xs"
                          >
                            Rebaixar a Bebum
                          </Button>
                        ))}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={removeMutation.isPending}
                        onClick={() =>
                          removeMutation
                            .mutateAsync({ tavernId: tavern.id, memberId: member.id })
                            .then(() => toast.success('Membro removido da Taberna.'))
                        }
                        className="border-red-600/40 text-red-300 hover:bg-red-950/40 text-xs"
                      >
                        <UserMinus className="w-3.5 h-3.5 mr-1" />
                        Remover
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
