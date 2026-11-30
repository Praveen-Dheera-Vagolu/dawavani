import { Router } from 'express';
import multer from 'multer';
import {
  getPrescriptionById,
  insertAuditEvent,
} from '../db/queries.js';
import { attemptLogDose, checkDoseStatus } from '../engine/doseGuard.js';
import { normalizeVoiceQuery } from '../engine/intentNormalizer.js';
import { requireDawaVaniKey } from '../middleware/apiKeyAuth.js';
import { generatePrescriptionAssistantReply } from '../services/geminiService.js';
import {
  synthesizeSpeech,
  transcribeAudio,
} from '../services/sarvamService.js';
import { formatSpokenText } from '../utils/spokenTemplates.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.post(
  '/query',
  requireDawaVaniKey,
  upload.single('audio'),
  async (req, res, next) => {
    try {
      const language = req.body?.language || 'hi-IN';
      const rawRxId = req.body?.prescriptionId;

      if (!rawRxId || !/^\d+$/.test(String(rawRxId))) {
        return res.status(400).json({ ok: false, error: 'Valid prescriptionId is required' });
      }

      const prescription = getPrescriptionById(Number(rawRxId));
      if (!prescription) {
        return res.status(404).json({ ok: false, error: 'Prescription not found' });
      }

      let transcript = '';
      if (req.file) {
        const keyterms = prescription.regimen_items.flatMap((item) => [
          item.brand_name,
          item.salt_name,
        ]);
        const stt = await transcribeAudio(
          req.file.buffer,
          req.file.mimetype,
          language,
          keyterms
        );
        if (stt.keyMissing) {
          return res.status(200).json({
            ok: false,
            keyMissing: true,
            errorCode: stt.errorCode,
            message: stt.message,
          });
        }
        if (stt.error) {
          return res.status(422).json({
            ok: false,
            error: true,
            message: stt.message,
          });
        }
        transcript = stt.transcript;
      } else {
        transcript = String(req.body?.transcript ?? '');
      }

      const normalized = normalizeVoiceQuery(
        transcript,
        prescription.regimen_items,
        language
      );
      const intent = normalized.intent;
      let matchedItem = normalized.matchedItem;

      if (
        !matchedItem &&
        intent !== 'NOISE_OR_EMPTY' &&
        prescription.regimen_items.length === 1
      ) {
        matchedItem = prescription.regimen_items[0];
      }

      let actionType = 'CLARIFY';
      let clinicPhone = null;
      let previousTakenAt = null;
      let reason = null;
      let templateContext = { matchedItem, clinicPhone: prescription.clinic_phone };

      if (intent === 'NOISE_OR_EMPTY') {
        actionType = 'NOISE_RETRY';
        insertAuditEvent(prescription.id, 'NOISE_RETRY', { transcript, language });
      } else if (matchedItem && matchedItem.status === 'NEEDS_VERIFICATION') {
        actionType = 'CALL_CLINIC';
        clinicPhone = prescription.clinic_phone;
        reason = 'NEEDS_VERIFICATION';
        templateContext = {
          matchedItem,
          clinicPhone,
          reason,
        };
        insertAuditEvent(prescription.id, 'LOW_CONFIDENCE_REFUSAL', {
          regimen_item_id: matchedItem.id,
          brand_name: matchedItem.brand_name,
          intent,
          transcript,
        });
      } else if (intent === 'SIDE_EFFECT') {
        actionType = 'CALL_CLINIC';
        clinicPhone = prescription.clinic_phone;
        reason = 'SIDE_EFFECT';
        templateContext = {
          matchedItem,
          clinicPhone,
          reason,
        };
        insertAuditEvent(prescription.id, 'SIDE_EFFECT_ESCALATION', {
          regimen_item_id: matchedItem?.id ?? null,
          transcript,
        });
      } else if (intent === 'CHECK_DOUBLE_DOSE') {
        if (!matchedItem) {
          actionType = 'CLARIFY';
        } else {
          const status = checkDoseStatus(matchedItem.id, matchedItem.meal_window);
          if (status.taken) {
            actionType = 'BLOCK_DOUBLE_DOSE';
            previousTakenAt = status.log?.taken_at || null;
            templateContext = {
              matchedItem,
              mealWindow: matchedItem.meal_window,
              previousTakenAt,
            };
            insertAuditEvent(prescription.id, 'DOUBLE_DOSE_BLOCK', {
              regimen_item_id: matchedItem.id,
              brand_name: matchedItem.brand_name,
              meal_window: matchedItem.meal_window,
              previous_taken_at: previousTakenAt,
            });
          } else {
            actionType = 'SAFE_TO_TAKE';
            templateContext = { matchedItem, mealWindow: matchedItem.meal_window };
          }
        }
      } else if (intent === 'LOG_DOSE') {
        if (!matchedItem) {
          actionType = 'CLARIFY';
        } else {
          const logRes = attemptLogDose(prescription.id, matchedItem);
          if (logRes.action === 'DOSE_LOGGED') {
            actionType = 'DOSE_LOGGED';
            templateContext = {
              matchedItem,
              mealWindow: logRes.mealWindow,
            };
          } else if (logRes.action === 'BLOCK_DOUBLE_DOSE') {
            actionType = 'BLOCK_DOUBLE_DOSE';
            previousTakenAt = logRes.previousTakenAt || null;
            templateContext = {
              matchedItem,
              mealWindow: logRes.mealWindow,
              previousTakenAt,
            };
          } else {
            actionType = 'CALL_CLINIC';
            clinicPhone = prescription.clinic_phone;
            reason = 'NEEDS_VERIFICATION';
            templateContext = { matchedItem, clinicPhone, reason };
          }
        }
      } else if (intent === 'CHECK_FOOD') {
        actionType = matchedItem ? 'FOOD_GUIDANCE' : 'CLARIFY';
      } else if (intent === 'CHECK_TIMING') {
        actionType = matchedItem ? 'TIMING_GUIDANCE' : 'CLARIFY';
      } else {
        actionType = 'CLARIFY';
      }

      let spokenText = '';
      let spokenTextEn = '';
      let aiModel = null;

      // Grounded Gemini AI Assistant handles open-ended / symptom-based / multi-medicine queries dynamically
      if (actionType === 'CLARIFY' && transcript.trim()) {
        const doseStatusMap = {};
        for (const item of prescription.regimen_items) {
          doseStatusMap[item.id] = checkDoseStatus(item.id, item.meal_window);
        }
        const aiReply = await generatePrescriptionAssistantReply({
          query: transcript,
          language,
          prescription,
          doseStatusMap,
        });
        if (aiReply.ok && aiReply.spokenReply) {
          spokenText = aiReply.spokenReply;
          spokenTextEn = aiReply.englishSummary || aiReply.spokenReply;
          aiModel = aiReply.model || null;
          if (aiReply.matchedItem) {
            matchedItem = aiReply.matchedItem;
          }
          actionType =
            matchedItem?.status === 'NEEDS_VERIFICATION'
              ? 'CALL_CLINIC'
              : aiReply.suggestedAction || 'AI_GUIDANCE';
          if (actionType === 'CALL_CLINIC') {
            clinicPhone = prescription.clinic_phone;
            reason = 'NEEDS_VERIFICATION';
          }
        }
      }

      if (!spokenText) {
        spokenText = formatSpokenText(actionType, templateContext, language);
        spokenTextEn = formatSpokenText(actionType, templateContext, 'en-IN');
      }

      const tts = await synthesizeSpeech(spokenText, language);

      return res.json({
        ok: true,
        transcript,
        intent,
        actionType,
        reason,
        matchedItem,
        clinicPhone,
        spokenText,
        spokenTextEn,
        aiModel,
        audioBase64: tts.audioBase64,
        audioMimeType: tts.audioMimeType,
        ttsFallback: tts.audioBase64 ? 'sarvam' : 'browser',
        meta: {
          previousTakenAt,
          prescriptionId: prescription.id,
          language,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
