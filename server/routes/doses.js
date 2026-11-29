import { Router } from 'express';
import {
  getAuditEventsByPrescription,
  getPrescriptionById,
  resetTodayDosesAndAudits,
} from '../db/queries.js';
import { attemptLogDose, getTodayISTDate } from '../engine/doseGuard.js';
import { requireDawaVaniKey } from '../middleware/apiKeyAuth.js';
import { synthesizeSpeech } from '../services/sarvamService.js';
import { formatSpokenText } from '../utils/spokenTemplates.js';

const router = Router();

router.post('/log', requireDawaVaniKey, async (req, res, next) => {
  try {
    const {
      prescriptionId,
      regimenItemId,
      mealWindow,
      language = 'hi-IN',
    } = req.body || {};

    if (!prescriptionId || !/^\d+$/.test(String(prescriptionId))) {
      return res.status(400).json({ ok: false, error: 'Valid prescriptionId is required' });
    }
    if (!regimenItemId || !/^\d+$/.test(String(regimenItemId))) {
      return res.status(400).json({ ok: false, error: 'Valid regimenItemId is required' });
    }

    const prescription = getPrescriptionById(Number(prescriptionId));
    if (!prescription) {
      return res.status(404).json({ ok: false, error: 'Prescription not found' });
    }

    const item = prescription.regimen_items.find(
      (i) => i.id === Number(regimenItemId)
    );
    if (!item) {
      return res.status(404).json({ ok: false, error: 'Regimen item not found' });
    }

    const result = attemptLogDose(prescription.id, item, mealWindow);
    const templateAction =
      result.action === 'CALL_CLINIC_REQUIRED' ? 'CALL_CLINIC' : result.action;

    const spokenText = formatSpokenText(
      templateAction,
      {
        matchedItem: item,
        mealWindow: result.mealWindow || mealWindow || item.meal_window,
        previousTakenAt: result.previousTakenAt,
        clinicPhone: prescription.clinic_phone,
      },
      language
    );
    const tts = await synthesizeSpeech(spokenText, language);

    return res.json({
      ok: true,
      ...result,
      spokenText,
      audioBase64: tts.audioBase64,
      audioMimeType: tts.audioMimeType,
      ttsFallback: tts.audioBase64 ? 'sarvam' : 'browser',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/audit/:prescriptionId', (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.prescriptionId)) {
      return res.status(400).json({ ok: false, error: 'Invalid prescriptionId' });
    }
    const prescriptionId = Number(req.params.prescriptionId);
    const prescription = getPrescriptionById(prescriptionId);
    if (!prescription) {
      return res.status(404).json({ ok: false, error: 'Prescription not found' });
    }

    const events = getAuditEventsByPrescription(prescriptionId);
    return res.json({
      ok: true,
      prescriptionId,
      events,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/reset', requireDawaVaniKey, (req, res, next) => {
  try {
    const rawRxId = req.body?.prescriptionId;
    if (!rawRxId || !/^\d+$/.test(String(rawRxId))) {
      return res.status(400).json({ ok: false, error: 'Valid prescriptionId is required' });
    }
    const prescriptionId = Number(rawRxId);
    const prescription = getPrescriptionById(prescriptionId);
    if (!prescription) {
      return res.status(404).json({ ok: false, error: 'Prescription not found' });
    }

    const cleared = resetTodayDosesAndAudits(prescriptionId, getTodayISTDate());
    return res.json({
      ok: true,
      prescriptionId,
      ...cleared,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
