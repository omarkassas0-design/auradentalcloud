import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Pencil, Trash2, Loader2, Tags, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { clinicApi } from '@/lib/clinicApi';
import { useClinic } from '@/lib/useClinic';
import { useLanguage } from '@/lib/useLanguage';
import PageHeader from '@/components/shared/PageHeader';
import EmptyState from '@/components/shared/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const COPY = {
  ar: {
    title: 'إدارة التصنيفات', subtitle: 'تعديل أسماء التصنيفات أو حذفها مع العلاجات التابعة لها',
    back: 'العودة إلى العلاجات', edit: 'تعديل الاسم', delete: 'حذف التصنيف',
    treatments: 'علاج', treatmentsPlural: 'علاجات', noCategories: 'لا توجد تصنيفات حالياً',
    renameTitle: 'تعديل اسم التصنيف', name: 'اسم التصنيف', save: 'حفظ التعديل', cancel: 'إلغاء',
    deleteTitle: 'تأكيد حذف التصنيف', deleteDescription: 'سيتم حذف التصنيف وجميع قوالب العلاجات التابعة له. هذا الإجراء لا يحذف سجلات العلاجات الموجودة ضمن ملفات المرضى أو الخطط العلاجية.',
    typePrompt: 'اكتب DELETE حرفياً لتفعيل الحذف النهائي.',
    confirm: 'موافقة على الحذف', deleting: 'جارٍ الحذف...', duplicate: 'يوجد تصنيف آخر بهذا الاسم.',
    required: 'اسم التصنيف مطلوب.', renamed: 'تم تعديل اسم التصنيف بنجاح.',
    deleted: 'تم حذف التصنيف والعلاجات التابعة له.', deletePartial: 'تعذر إكمال الحذف. تم حذف {count} من العلاجات؛ حدّث القائمة وتحقق من الباقي.',
    failed: 'تعذر تنفيذ العملية: ', typeExact: 'يجب كتابة DELETE تماماً.',
  },
  en: {
    title: 'Manage Categories', subtitle: 'Rename categories or delete them with their treatments',
    back: 'Back to treatments', edit: 'Rename', delete: 'Delete category',
    treatments: 'treatment', treatmentsPlural: 'treatments', noCategories: 'No categories yet',
    renameTitle: 'Rename category', name: 'Category name', save: 'Save changes', cancel: 'Cancel',
    deleteTitle: 'Confirm category deletion', deleteDescription: 'This deletes the category and all treatment templates assigned to it. Existing treatment records in patient charts and treatment plans are not deleted.',
    typePrompt: 'Type DELETE exactly to enable permanent deletion.',
    confirm: 'Confirm deletion', deleting: 'Deleting...', duplicate: 'Another category already has this name.',
    required: 'Category name is required.', renamed: 'Category renamed successfully.',
    deleted: 'Category and its treatments deleted.', deletePartial: 'Deletion stopped after {count} treatments. Refresh the list and check the remaining items.',
    failed: 'Could not complete the operation: ', typeExact: 'You must type DELETE exactly.',
  },
  tr: {
    title: 'Kategorileri Yönet', subtitle: 'Kategorileri yeniden adlandırın veya tedavileriyle birlikte silin',
    back: 'Tedavilere dön', edit: 'Yeniden adlandır', delete: 'Kategoriyi sil',
    treatments: 'tedavi', treatmentsPlural: 'tedavi', noCategories: 'Henüz kategori yok',
    renameTitle: 'Kategori adını değiştir', name: 'Kategori adı', save: 'Değişiklikleri kaydet', cancel: 'İptal',
    deleteTitle: 'Kategori silmeyi onayla', deleteDescription: 'Kategori ve ona bağlı tüm tedavi şablonları silinir. Hasta dosyalarındaki ve tedavi planlarındaki mevcut tedavi kayıtları silinmez.',
    typePrompt: 'Silme işlemini etkinleştirmek için DELETE yazın.',
    confirm: 'Silmeyi onayla', deleting: 'Siliniyor...', duplicate: 'Bu adda başka bir kategori var.',
    required: 'Kategori adı zorunludur.', renamed: 'Kategori adı güncellendi.',
    deleted: 'Kategori ve tedavileri silindi.', deletePartial: 'Silme {count} tedaviden sonra durdu. Listeyi yenileyip kalanları kontrol edin.',
    failed: 'İşlem tamamlanamadı: ', typeExact: 'Tam olarak DELETE yazmalısınız.',
  },
};

export default function TreatmentCategories() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { clinic } = useClinic();
  const { lang, isRTL } = useLanguage();
  const c = COPY[lang] || COPY.en;
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryName, setCategoryName] = useState('');
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [deleteText, setDeleteText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: treatments = [], isLoading, error } = useQuery({
    queryKey: ['treatments', clinic?.id],
    queryFn: () => clinicApi.filter('Treatment', { clinic_id: clinic.id }),
    enabled: !!clinic?.id,
    staleTime: 0,
  });

  const categories = useMemo(() => {
    const groups = new Map();
    treatments.forEach((item) => {
      const name = (item.category || '').trim();
      if (!name) return;
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(item);
    });
    return Array.from(groups, ([name, items]) => ({ name, items }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [treatments]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['treatments'] });
  };

  const openRename = (category) => {
    setEditingCategory(category);
    setCategoryName(category.name);
  };

  const saveRename = async () => {
    const nextName = categoryName.trim();
    if (!nextName) return toast.error(c.required);
    if (nextName === editingCategory?.name) {
      setEditingCategory(null);
      return;
    }
    if (categories.some((item) => item.name.toLocaleLowerCase() === nextName.toLocaleLowerCase())) {
      return toast.error(c.duplicate);
    }

    setIsSaving(true);
    let updated = 0;
    try {
      for (const treatment of editingCategory.items) {
        await clinicApi.update('Treatment', treatment.id, { category: nextName });
        updated += 1;
      }
      await refresh();
      setEditingCategory(null);
      toast.success(c.renamed);
    } catch (error) {
      await refresh();
      toast.error(updated > 0
        ? c.deletePartial.replace('{count}', String(updated))
        : c.failed + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (deleteText !== 'DELETE' || !deletingCategory || isDeleting) return;
    setIsDeleting(true);
    let deleted = 0;
    try {
      // Delete sequentially so each record is audited by the clinic-scoped API.
      for (const treatment of deletingCategory.items) {
        await clinicApi.delete('Treatment', treatment.id);
        deleted += 1;
      }
      await refresh();
      setDeletingCategory(null);
      setDeleteText('');
      toast.success(c.deleted);
    } catch (error) {
      await refresh();
      toast.error(deleted > 0
        ? c.deletePartial.replace('{count}', String(deleted))
        : c.failed + error.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={c.title}
        subtitle={c.subtitle}
        showBack
        backPath="/treatments"
        actionLabel={c.back}
        onAction={() => navigate('/treatments')}
      />

      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
      ) : error ? (
        <Card><CardContent className="p-5 text-sm text-destructive">{c.failed}{error.message}</CardContent></Card>
      ) : categories.length === 0 ? (
        <EmptyState icon={Tags} title={c.noCategories} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {categories.map((category) => (
            <Card key={category.name} className="glass border-0 shadow-sm">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-base break-words">{category.name}</h2>
                    <Badge variant="secondary" className="mt-1">
                      {category.items.length} {category.items.length === 1 ? c.treatments : c.treatmentsPlural}
                    </Badge>
                  </div>
                  <Tags className="h-5 w-5 shrink-0 text-primary" />
                </div>
                <div className="space-y-1.5 border-t pt-3">
                  {category.items.slice(0, 4).map((item) => (
                    <div key={item.id} className="flex justify-between gap-2 text-sm">
                      <span className="truncate">{item.name}</span>
                      <span className="text-muted-foreground tabular-nums shrink-0">{item.default_price || 0} {item.currency}</span>
                    </div>
                  ))}
                  {category.items.length > 4 && (
                    <p className="text-xs text-muted-foreground">+{category.items.length - 4}</p>
                  )}
                </div>
                <div className="flex justify-end gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" onClick={() => openRename(category)}>
                    <Pencil className="h-4 w-4 me-1.5" />{c.edit}
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => { setDeletingCategory(category); setDeleteText(''); }}>
                    <Trash2 className="h-4 w-4 me-1.5" />{c.delete}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editingCategory} onOpenChange={(open) => { if (!open && !isSaving) setEditingCategory(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c.renameTitle}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>{c.name}</Label>
            <Input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} autoFocus />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditingCategory(null)} disabled={isSaving}>{c.cancel}</Button>
            <Button onClick={saveRename} disabled={isSaving || !categoryName.trim()}>
              {isSaving && <Loader2 className="h-4 w-4 me-2 animate-spin" />}{c.save}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingCategory} onOpenChange={(open) => {
        if (!open && !isDeleting) { setDeletingCategory(null); setDeleteText(''); }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />{c.deleteTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {c.deleteDescription}
              {deletingCategory && <span className="block mt-2 font-semibold text-foreground">{deletingCategory.name} · {deletingCategory.items.length}</span>}
              <span className="block mt-3">{c.typePrompt}</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label>DELETE</Label>
            <Input value={deleteText} onChange={(event) => setDeleteText(event.target.value)} autoComplete="off" autoFocus dir="ltr" />
          </div>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => { setDeletingCategory(null); setDeleteText(''); }} disabled={isDeleting}>{c.cancel}</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteText !== 'DELETE' || isDeleting}>
              {isDeleting && <Loader2 className="h-4 w-4 me-2 animate-spin" />}{isDeleting ? c.deleting : c.confirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
