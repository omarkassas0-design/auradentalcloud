import { clinicApi } from '@/lib/clinicApi';
import { toast } from 'sonner';
import { queryClientInstance } from '@/lib/query-client';

const BUILT_IN_FIELDS = ['id', 'created_date', 'updated_date', 'created_by_id'];

const ENTITY_QUERY_ALIASES = {
  Patient: ['patient', 'patients', 'paginatedpatients'],
  Doctor: ['doctor', 'doctors', 'paginateddoctors', 'eligibledoctors'],
  Appointment: ['appointment', 'appointments'],
  Treatment: ['treatment', 'treatments'],
  PatientTreatment: ['patienttreatment', 'patienttreatments', 'patient_treatments', 'patient-treatments'],
  Payment: ['payment', 'payments'],
  Invoice: ['invoice', 'invoices'],
  Purchase: ['purchase', 'purchases'],
  Laboratory: ['laboratory', 'laboratories', 'paginatedlabs'],
  LabCase: ['labcase', 'lab_cases', 'lab-cases'],
  Staff: ['staff', 'staffs'],
  Expense: ['expense', 'expenses', 'monthlyexpenses', 'paginatedexpenses'],
  DoctorPayout: ['doctorpayout', 'doctor_payouts', 'doctor-payouts'],
  PatientFile: ['patientfile', 'patientfiles', 'patient_files', 'patient-files'],
  ScheduledReport: ['scheduledreport', 'scheduledreports'],
  ConsentForm: ['consentform', 'consent_forms', 'consent-forms'],
};

function queryBelongsToEntity(queryKey, entityName) {
  const aliases = ENTITY_QUERY_ALIASES[entityName] || [String(entityName).toLowerCase()];
  return queryKey.some((part) => typeof part === 'string' && aliases.includes(part.toLowerCase()));
}

function removeRecordFromPage(page, id) {
  if (!page || typeof page !== 'object') return page;
  const next = { ...page };
  for (const key of ['records', 'items', 'results', 'rows', 'expenses', 'purchases', 'files']) {
    if (Array.isArray(next[key])) {
      next[key] = next[key].filter((item) => item?.id !== id);
    }
  }
  return next;
}

function removeRecordFromCache(data, id) {
  if (Array.isArray(data)) {
    return data.filter((item) => item?.id !== id).map((item) => {
      if (item && Array.isArray(item.records)) return removeRecordFromPage(item, id);
      return item;
    });
  }
  if (!data || typeof data !== 'object') return data;

  const next = { ...data };
  let changed = false;
  for (const key of ['records', 'items', 'results', 'rows', 'data', 'expenses', 'purchases', 'files']) {
    if (Array.isArray(next[key])) {
      next[key] = next[key].filter((item) => item?.id !== id);
      changed = true;
    }
  }
  if (Array.isArray(next.pages)) {
    next.pages = next.pages.map((page) => removeRecordFromPage(page, id));
    changed = true;
  }
  return changed ? next : data;
}

/**
 * Secure, audit-backed delete with an 8-second Undo option.
 * Remove the row from entity-specific React Query caches immediately, restore
 * the cache on API failure, and keep the server audit snapshot as restore source.
 */
export async function deleteWithUndo(entityName, record, label = 'Record', onRestored, overrideClinicId) {
  const snapshots = [];
  queryClientInstance.getQueryCache().findAll({
    predicate: (query) => queryBelongsToEntity(query.queryKey, entityName),
  }).forEach((query) => {
    const oldData = query.state?.data;
    if (oldData === undefined) return;
    const newData = removeRecordFromCache(oldData, record.id);
    if (newData === oldData) return;
    snapshots.push({ key: query.queryKey, data: oldData });
    queryClientInstance.setQueryData(query.queryKey, newData);
  });

  let result;
  try {
    result = await clinicApi.delete(entityName, record.id, overrideClinicId);
  } catch (error) {
    // Roll back only when the authoritative server delete itself failed.
    snapshots.forEach(({ key, data }) => queryClientInstance.setQueryData(key, data));
    throw error;
  }

  queryClientInstance.invalidateQueries({ queryKey: ['auditLog'] });
  const auditId = result?.audit_id;

  toast.success(`${label} deleted`, {
    action: {
      label: 'Undo',
      onClick: async () => {
        try {
          if (auditId) {
            await clinicApi.restore(entityName, auditId, overrideClinicId);
          } else {
            const restoreData = { ...record };
            BUILT_IN_FIELDS.forEach((field) => delete restoreData[field]);
            await clinicApi.create(entityName, restoreData, overrideClinicId);
          }
        } catch (error) {
          toast.error(`Failed to restore: ${error.message}`);
          return;
        }

        toast.success(`${label} restored`);
        if (onRestored) {
          try { await onRestored(); }
          catch (error) { console.warn('Restore succeeded but list refresh failed:', error); }
        }
        queryClientInstance.invalidateQueries({ queryKey: ['auditLog'] });
      },
    },
    duration: 8000,
  });

  // Refresh related data after confirmed server success. A refresh error must
  // never make the UI pretend the completed server deletion failed.
  if (onRestored) {
    try { await onRestored(); }
    catch (error) { console.warn('Delete succeeded but list refresh failed:', error); }
  }
  return result;
}
