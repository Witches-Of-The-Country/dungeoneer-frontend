'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Beer, Loader2 } from 'lucide-react';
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
import { useCreateTavern, type TavernVisibility } from '@/lib/api/taverns';

const createTavernSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'O nome da Taberna deve ter pelo menos 3 caracteres.')
    .max(100, 'O nome da Taberna deve ter no máximo 100 caracteres.'),
  description: z
    .string()
    .trim()
    .max(1000, 'A descrição deve ter no máximo 1000 caracteres.')
    .optional(),
  visibility: z.enum(['PUBLIC', 'PRIVATE']),
});

type CreateTavernFormValues = z.infer<typeof createTavernSchema>;

export interface CreateTavernModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (tavernId: string) => void;
}

export function CreateTavernModal({ open, onClose, onCreated }: CreateTavernModalProps) {
  const createMutation = useCreateTavern();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateTavernFormValues>({
    resolver: zodResolver(createTavernSchema),
    defaultValues: {
      name: '',
      description: '',
      visibility: 'PUBLIC',
    },
  });

  const visibility = watch('visibility');

  const onSubmit = async (values: CreateTavernFormValues) => {
    try {
      const created = await createMutation.mutateAsync({
        name: values.name,
        description: values.description || undefined,
        visibility: values.visibility as TavernVisibility,
      });
      toast.success(`Taberna "${created.name}" criada com sucesso!`);
      reset();
      onClose();
      onCreated?.(created.id);
    } catch {
      // Handled by apiFetch toast
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-lg bg-slate-950 border-amber-900/60 text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-xl font-serif text-amber-200 flex items-center gap-2">
            <Beer className="w-5 h-5 text-amber-400" />
            Criar Nova Taberna
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-400">
            Crie sua comunidade homebrew para compartilhar magias, talentos, itens, classes e linhagens com outros aventureiros.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tavern-name" className="text-xs uppercase tracking-wider text-slate-300">
              Nome da Taberna *
            </Label>
            <Input
              id="tavern-name"
              placeholder="Ex: A Caneca do Dragão"
              className="bg-slate-900 border-slate-700 text-amber-50"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs text-red-400">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tavern-description" className="text-xs uppercase tracking-wider text-slate-300">
              Descrição
            </Label>
            <textarea
              id="tavern-description"
              rows={3}
              placeholder="Descreva o tema, cenário e regras da casa desta Taberna..."
              className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-amber-50 focus:outline-none focus:border-amber-500"
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs text-red-400">{errors.description.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider text-slate-300">
              Visibilidade
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setValue('visibility', 'PUBLIC')}
                className={`p-3 rounded-lg border text-left transition-all ${
                  visibility === 'PUBLIC'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-100'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-sm font-semibold">Pública</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Visível no diretório para qualquer jogador usar em fichas.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setValue('visibility', 'PRIVATE')}
                className={`p-3 rounded-lg border text-left transition-all ${
                  visibility === 'PRIVATE'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-100'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-sm font-semibold">Privada</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Acesso restrito a membros com código de convite.
                </div>
              </button>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={createMutation.isPending}
              className="border-slate-700 text-slate-300"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-serif font-bold"
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Criando...
                </>
              ) : (
                'Criar Taberna'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
