'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { KeyRound, AlertCircle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api/client';
import { useJoinTavernByCode } from '@/lib/api/taverns';

const joinSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(4, 'O código de convite deve ter pelo menos 4 caracteres.'),
});

type JoinFormValues = z.infer<typeof joinSchema>;

export interface JoinByCodeModalProps {
  open: boolean;
  onClose: () => void;
}

export function JoinByCodeModal({ open, onClose }: JoinByCodeModalProps) {
  const joinMutation = useJoinTavernByCode();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JoinFormValues>({
    resolver: zodResolver(joinSchema),
    defaultValues: {
      inviteCode: '',
    },
  });

  const onSubmit = async (values: JoinFormValues) => {
    setServerError(null);
    try {
      await joinMutation.mutateAsync(values.inviteCode);
      toast.success('Solicitação enviada! Aguardando aprovação como Bebum.');
      reset();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.detail);
      } else if (err instanceof Error) {
        setServerError(err.message);
      } else {
        setServerError('Não foi possível entrar na Taberna. Verifique o código informado.');
      }
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) {
          setServerError(null);
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-md bg-slate-950 border-amber-900/60 text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif text-amber-200 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-400" />
            Entrar por Código de Convite
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-400">
            Informe o código de convite fornecido pelo Taberneiro ou Garçom.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-red-300 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="join-invite-code" className="text-xs uppercase tracking-wider text-slate-300">
              Código de Convite *
            </Label>
            <Input
              id="join-invite-code"
              placeholder="Ex: li0EFu5mJzC5HKd0EqBhZA"
              className="bg-slate-900 border-slate-700 text-amber-50 font-mono"
              {...register('inviteCode')}
            />
            {errors.inviteCode && (
              <p className="text-xs text-red-400">{errors.inviteCode.message}</p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={joinMutation.isPending}
              className="border-slate-700 text-slate-300"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={joinMutation.isPending}
              className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-serif font-bold"
            >
              {joinMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Solicitando...
                </>
              ) : (
                'Solicitar Entrada'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
